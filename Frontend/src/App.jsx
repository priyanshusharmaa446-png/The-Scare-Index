import { useEffect, useState } from 'react';
import SignIn from './pages/sign-in';
import Home from './pages/home';
import Movie from './components/movie';
import Navbar from './components/navbar';
import Profile from './pages/profile';
import MoviesSection from './pages/moviesSection';
import SeriesSection from './pages/seriesSection';
import { apiFetch, readApiJson } from './api.js';

function readMovieTitle(pathname) {
  const moviePathPrefix = '/movie/';
  if (!pathname.startsWith(moviePathPrefix)) {
    return null;
  }

  try {
    return decodeURIComponent(pathname.slice(moviePathPrefix.length));
  } catch {
    return '';
  }
}

function readTmdbMetadata(search) {
  const searchParams = new URLSearchParams(search);
  const tmdbId = Number(searchParams.get('tmdbId'));
  const mediaType = searchParams.get('mediaType');
  const posterUrl = searchParams.get('posterUrl');

  if (
    !Number.isSafeInteger(tmdbId) ||
    tmdbId < 1 ||
    !['movies', 'series'].includes(mediaType)
  ) {
    return null;
  }

  let parsedPosterUrl;
  try {
    parsedPosterUrl = new URL(posterUrl);
  } catch {
    return null;
  }

  if (
    parsedPosterUrl.protocol !== 'https:' ||
    parsedPosterUrl.hostname !== 'image.tmdb.org' ||
    !parsedPosterUrl.pathname.startsWith('/t/p/')
  ) {
    return null;
  }

  return { tmdbId, mediaType, posterUrl: parsedPosterUrl.href };
}

function App() {
  const [user, setUser] = useState(null);
  const [authStatus, setAuthStatus] = useState('checking');
  const [sessionError, setSessionError] = useState('');
  const initialPath = window.location.pathname;
  const [currentLocation, setCurrentLocation] = useState(
    initialPath === '/movies'
      ? '/'
      : `${window.location.pathname}${window.location.search}`,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [searchVersion, setSearchVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function restoreSession() {
      try {
        const response = await apiFetch('/api/auth/session', {
          signal: controller.signal,
        });
        const result = await readApiJson(response);

        if (!response.ok) {
          throw new Error(result.error || 'Unable to verify your session.');
        }
        if (
          !result ||
          (result.user !== null && (
            typeof result.user?.name !== 'string' ||
            typeof result.user?.email !== 'string'
          ))
        ) {
          throw new Error('The session service returned invalid account data.');
        }

        setUser(result.user);
        setSessionError('');
      } catch (error) {
        if (!controller.signal.aborted) {
          setUser(null);
          setSessionError(
            error instanceof Error
              ? error.message
              : 'Unable to verify your session.',
          );
        }
      } finally {
        if (!controller.signal.aborted) setAuthStatus('ready');
      }
    }

    restoreSession();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (window.location.pathname === '/movies') {
      window.history.replaceState({}, '', '/');
    }

    const handlePopState = () => {
      setCurrentLocation(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const authenticate = async (formData, isSignUp) => {
    const response = await apiFetch(`/api/auth/${isSignUp ? 'signup' : 'signin'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const result = await readApiJson(response);

    if (!response.ok) {
      throw new Error(result.error || 'Authentication failed. Please try again.');
    }

    setUser(result.user);
    setSessionError('');
    setAuthStatus('ready');
  };

  const signOut = async () => {
    const response = await apiFetch('/api/auth/signout', { method: 'POST' });
    const result = await readApiJson(response);

    if (!response.ok) {
      throw new Error(result.error || 'Unable to sign out. Please try again.');
    }

    setUser(null);
  };

  const handleSearch = (query) => {
    setSearchQuery(query);
    setSearchVersion((version) => version + 1);
  };

  const openMovie = (title, media) => {
    const moviePath = `/movie/${encodeURIComponent(title)}`;
    const movieQuery = media?.tmdbId && media?.mediaType
      ? `?${new URLSearchParams({
        tmdbId: String(media.tmdbId),
        mediaType: media.mediaType,
        posterUrl: media.posterUrl ?? '',
      }).toString()}`
      : '';
    const movieLocation = `${moviePath}${movieQuery}`;
    window.history.pushState({}, '', movieLocation);
    setCurrentLocation(movieLocation);
  };

  const openHome = () => {
    window.history.pushState({}, '', '/');
    setCurrentLocation('/');
  };

  const openProfile = () => {
    window.history.pushState({}, '', '/profile');
    setCurrentLocation('/profile');
  };

  const openMovies = () => {
    window.history.pushState({}, '', '/movies');
    setCurrentLocation('/movies');
  };

  const openSeries = () => {
    window.history.pushState({}, '', '/series');
    setCurrentLocation('/series');
  };

  const currentPath = new URL(currentLocation, window.location.origin).pathname;
  const movieTitle = readMovieTitle(currentPath);
  const movieMetadata = movieTitle !== null
    ? readTmdbMetadata(new URL(currentLocation, window.location.origin).search)
    : null;
  const isProfile = currentPath === '/profile';
  const isMovies = currentPath === '/movies';
  const isSeries = currentPath === '/series';
  const isHome = movieTitle === null && !isProfile && !isMovies && !isSeries;

  if (authStatus === 'checking') {
    return (
      <main className="auth-page">
        <p role="status">Checking your session…</p>
      </main>
    );
  }

  if (!user) {
    return <SignIn onSubmit={authenticate} statusMessage={sessionError} />;
  }

  return (
    <>
      <Navbar
        user={user}
        onSignOut={signOut}
        onSearch={handleSearch}
        onHomeClick={openHome}
        onProfileClick={openProfile}
        onMoviesClick={openMovies}
        onSeriesClick={openSeries}
        isHome={isHome}
        isProfile={isProfile}
        isMovies={isMovies}
        isSeries={isSeries}
      />
      {movieTitle !== null ? (
        <Movie
          title={movieTitle}
          user={user}
          tmdbId={movieMetadata?.tmdbId}
          mediaType={movieMetadata?.mediaType}
          posterUrl={movieMetadata?.posterUrl}
        />
      ) : isProfile ? (
        <Profile user={user} onExplore={openHome} />
      ) : isMovies ? (
        <MoviesSection
          user={user}
          searchQuery={searchQuery}
          searchVersion={searchVersion}
          onMovieSelect={openMovie}
        />
      ) : isSeries ? (
        <SeriesSection
          user={user}
          searchQuery={searchQuery}
          searchVersion={searchVersion}
          onMovieSelect={openMovie}
        />
      ) : (
        <Home
          user={user}
          searchQuery={searchQuery}
          onMovieSelect={openMovie}
          onMoviesClick={openMovies}
          onSeriesClick={openSeries}
        />
      )}
    </>
  );
}

export default App