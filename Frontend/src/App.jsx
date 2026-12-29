import { useEffect, useState } from 'react';
import SignIn from './pages/sign-in';
import Home from './pages/home';
import Movie from './components/movie';
import Navbar from './components/navbar';
import Profile from './pages/profile';
import MoviesSection from './pages/moviesSection';
import SeriesSection from './pages/seriesSection';
import AnimeSection from './pages/animeSection';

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

function App() {
  const [user, setUser] = useState(null);
  const initialPath = window.location.pathname;
  const [currentPath, setCurrentPath] = useState(
    initialPath === '/movies' ? '/' : initialPath,
  );
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (window.location.pathname === '/movies') {
      window.history.replaceState({}, '', '/');
    }

    const handlePopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const authenticate = async (formData, isSignUp) => {
    const response = await fetch(`/api/auth/${isSignUp ? 'signup' : 'signin'}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || 'Authentication failed. Please try again.');
    }

    setUser(result.user);
  };

  const openMovie = (title) => {
    const moviePath = `/movie/${encodeURIComponent(title)}`;
    window.history.pushState({}, '', moviePath);
    setCurrentPath(moviePath);
  };

  const openHome = () => {
    window.history.pushState({}, '', '/');
    setCurrentPath('/');
  };

  const openProfile = () => {
    window.history.pushState({}, '', '/profile');
    setCurrentPath('/profile');
  };

  const openMovies = () => {
    window.history.pushState({}, '', '/movies');
    setCurrentPath('/movies');
  };

  const openSeries = () => {
    window.history.pushState({}, '', '/series');
    setCurrentPath('/series');
  };

  const openAnime = () => {
    window.history.pushState({}, '', '/anime');
    setCurrentPath('/anime');
  };

  const movieTitle = readMovieTitle(currentPath);
  const isProfile = currentPath === '/profile';
  const isMovies = currentPath === '/movies';
  const isSeries = currentPath === '/series';
  const isAnime = currentPath === '/anime';
  const isHome = movieTitle === null && !isProfile && !isMovies && !isSeries && !isAnime;

  if (user) {
    return (
      <>
        <Navbar
          user={user}
          onSignOut={() => setUser(null)}
          onSearch={setSearchQuery}
          onHomeClick={openHome}
          onProfileClick={openProfile}
          onMoviesClick={openMovies}
          onSeriesClick={openSeries}
          onAnimeClick={openAnime}
          isHome={isHome}
          isProfile={isProfile}
          isMovies={isMovies}
          isSeries={isSeries}
          isAnime={isAnime}
        />
        {movieTitle !== null ? (
          <Movie title={movieTitle} user={user} />
        ) : isProfile ? (
          <Profile user={user} onExplore={openHome} />
        ) : isMovies ? (
          <MoviesSection
            user={user}
            searchQuery={searchQuery}
            onMovieSelect={openMovie}
          />
        ) : isSeries ? (
          <SeriesSection
            user={user}
            searchQuery={searchQuery}
            onMovieSelect={openMovie}
          />
        ) : isAnime ? (
          <AnimeSection
            user={user}
            searchQuery={searchQuery}
            onMovieSelect={openMovie}
          />
        ) : (
          <Home
            user={user}
            searchQuery={searchQuery}
            onMovieSelect={openMovie}
            onMoviesClick={openMovies}
            onSeriesClick={openSeries}
            onAnimeClick={openAnime}
          />
        )}
      </>
    );
  }

  return <SignIn onSubmit={authenticate} />;
}

export default App