import { useEffect, useState } from 'react';
import HeroBar from '../components/heroBar';
import MovieCategoryRow from '../components/movieCategoryRow';
import MovieSelectionDialog from '../components/movieSelectionDialog';
import './home.css';

const categorySections = [
  {
    title: 'Movies',
    type: 'movies',
    href: '/movies',
    emptyMessage: 'No movies are available yet.',
  },
  {
    title: 'Series',
    type: 'series',
    href: '/series',
    emptyMessage: 'No series are available yet.',
  },
  {
    title: 'Anime',
    type: 'anime',
    href: '/anime',
    emptyMessage: 'No anime entries are available yet.',
  },
];

export default function Home({
  user,
  searchQuery,
  onMovieSelect,
  onMoviesClick,
  onSeriesClick,
  onAnimeClick,
}) {
  const [movies, setMovies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [selectionStep, setSelectionStep] = useState('watched');
  const [isSavingWishlist, setIsSavingWishlist] = useState(false);
  const [selectionMessage, setSelectionMessage] = useState('');
  const [selectionError, setSelectionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function fetchMovies() {
      try {
        const response = await fetch('/api/movies', { signal: controller.signal });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load movies.');
        }
        if (!Array.isArray(data)) {
          throw new Error('The movies service returned an invalid response.');
        }

        setMovies(data);
      } catch (fetchError) {
        if (!controller.signal.aborted) {
          setError(fetchError instanceof Error ? fetchError.message : 'Unable to load movies.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchMovies();
    return () => controller.abort();
  }, []);

  const normalizedQuery = searchQuery.toLowerCase();
  const matchingMovieCount = normalizedQuery
    ? movies.filter((movie) => movie.title.toLowerCase().includes(normalizedQuery)).length
    : 0;

  const startMovieSelection = (title) => {
    setSelectedMovie(title);
    setSelectionStep('watched');
    setSelectionMessage('');
    setSelectionError('');
  };

  const closeMovieSelection = () => {
    if (isSavingWishlist) return;
    setSelectedMovie(null);
    setSelectionMessage('');
    setSelectionError('');
  };

  const handleWatched = () => {
    const title = selectedMovie;
    closeMovieSelection();
    if (title) onMovieSelect(title);
  };

  const addToWishlist = async () => {
    if (!selectedMovie) return;

    setIsSavingWishlist(true);
    setSelectionError('');
    try {
      const response = await fetch('/api/profile/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: user.email, title: selectedMovie }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Unable to update your wishlist.');
      }
      if (typeof result.added !== 'boolean') {
        throw new Error('The wishlist service returned an invalid response.');
      }

      setSelectionMessage(result.added
        ? `${selectedMovie} was added to your wishlist.`
        : `${selectedMovie} is already in your wishlist.`);
      setSelectionStep('confirmation');
    } catch (wishlistError) {
      setSelectionError(
        wishlistError instanceof Error
          ? wishlistError.message
          : 'Unable to update your wishlist.',
      );
    } finally {
      setIsSavingWishlist(false);
    }
  };

  const categoryNavigation = {
    movies: onMoviesClick,
    series: onSeriesClick,
    anime: onAnimeClick,
  };

  return (
    <main className="catalog-page home-page">
      <section className="catalog-content" aria-labelledby="catalog-title">
        <div className="catalog-intro">
          <p className="catalog-eyebrow">THE SCARE INDEX</p>
          <h1 className="catalog-title" id="catalog-title">Horror movies</h1>
          <p className="catalog-description">Find your next favorite nightmare.</p>
        </div>

        {isLoading && <p className="catalog-status" role="status">Loading movies…</p>}
        {!isLoading && error && <p className="catalog-error" role="alert">{error}</p>}
        {!isLoading && !error && movies.length === 0 && (
          <p className="catalog-status">No movies found.</p>
        )}
        {!isLoading && !error && movies.length > 0 && (
          <HeroBar
            slides={movies.slice(0, 6)}
            onSelectMovie={startMovieSelection}
            paused={Boolean(selectedMovie)}
          />
        )}
        {!isLoading && !error && normalizedQuery && matchingMovieCount === 0 && movies.length > 0 && (
          <p className="catalog-search-status" role="status">
            No movie titles match “{searchQuery}”. The cards are blurred.
          </p>
        )}
        {!isLoading && !error && normalizedQuery && matchingMovieCount > 0 && movies.length > 0 && (
          <p className="catalog-search-status" role="status">
            {matchingMovieCount} {matchingMovieCount === 1 ? 'movie' : 'movies'} found.
          </p>
        )}

        {!isLoading && !error && movies.length > 0 && (
          <div className="home-categories">
            {categorySections.map((category) => (
              <MovieCategoryRow
                key={category.type}
                {...category}
                movies={movies}
                searchQuery={normalizedQuery}
                onViewAll={categoryNavigation[category.type]}
                onMovieSelect={startMovieSelection}
              />
            ))}
          </div>
        )}
      </section>

      <MovieSelectionDialog
        selectedMovie={selectedMovie}
        selectionStep={selectionStep}
        isSavingWishlist={isSavingWishlist}
        selectionMessage={selectionMessage}
        selectionError={selectionError}
        onClose={closeMovieSelection}
        onWatched={handleWatched}
        onChooseWishlist={() => setSelectionStep('wishlist')}
        onAddToWishlist={addToWishlist}
      />
    </main>
  );
}