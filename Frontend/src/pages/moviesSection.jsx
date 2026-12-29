import { useEffect, useState } from 'react';
import MovieCard from '../components/moviecard';
import './home.css';

export default function MoviesSection({ user, searchQuery, onMovieSelect }) {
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

        setMovies(data.filter((movie) => movie && movie.type === 'movies'));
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

  return (
    <main className="catalog-page">
      <section className="catalog-content" aria-labelledby="movies-title">
        <div className="catalog-intro">
          <p className="catalog-eyebrow">THE SCARE INDEX</p>
          <h1 className="catalog-title" id="movies-title">Movies</h1>
          <p className="catalog-description">Browse the movies in the collection.</p>
        </div>

        {isLoading && <p className="catalog-status" role="status">Loading movies…</p>}
        {!isLoading && error && <p className="catalog-error" role="alert">{error}</p>}
        {!isLoading && !error && movies.length === 0 && (
          <p className="catalog-status">No movies are available yet.</p>
        )}
        {!isLoading && !error && normalizedQuery && matchingMovieCount === 0 && movies.length > 0 && (
          <p className="catalog-search-status" role="status">
            No movie titles match “{searchQuery}”. The cards are blurred.
          </p>
        )}
        {!isLoading && !error && normalizedQuery && matchingMovieCount > 0 && (
          <p className="catalog-search-status" role="status">
            {matchingMovieCount} {matchingMovieCount === 1 ? 'movie' : 'movies'} found.
          </p>
        )}

        {!isLoading && !error && movies.length > 0 && (
          <div className="movie-grid">
            {movies.map((movie) => {
              const matches = movie.title.toLowerCase().includes(normalizedQuery);
              return (
                <MovieCard
                  key={movie.title}
                  title={movie.title}
                  image={movie.picture.url}
                  rating={`${movie.imdb_rating}/10`}
                  tsiScore={movie.tsi_score}
                  tsiRatingCount={movie.tsi_rating_count}
                  isHighlighted={Boolean(normalizedQuery) && matches}
                  isDimmed={Boolean(normalizedQuery) && !matches}
                  onClick={startMovieSelection}
                />
              );
            })}
          </div>
        )}
      </section>

      {selectedMovie && (
        <div
          className="movie-choice-backdrop"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeMovieSelection();
          }}
        >
          <section
            className="movie-choice-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="movie-choice-title"
            onKeyDown={(event) => {
              if (event.key === 'Escape') closeMovieSelection();
            }}
          >
            {selectionStep === 'watched' && (
              <>
                <p className="movie-choice-eyebrow">MOVIE SELECTION</p>
                <h2 id="movie-choice-title">Have you watched this movie?</h2>
                <p className="movie-choice-title">{selectedMovie}</p>
                <div className="movie-choice-actions">
                  <button
                    className="movie-choice-primary"
                    type="button"
                    autoFocus
                    onClick={handleWatched}
                  >
                    Yes
                  </button>
                  <button
                    className="movie-choice-secondary"
                    type="button"
                    onClick={() => setSelectionStep('wishlist')}
                  >
                    No
                  </button>
                </div>
              </>
            )}

            {selectionStep === 'wishlist' && (
              <>
                <p className="movie-choice-eyebrow">YOUR WISHLIST</p>
                <h2 id="movie-choice-title">Would you like to add it to your wishlist?</h2>
                <p className="movie-choice-title">{selectedMovie}</p>
                {selectionError && <p className="movie-choice-error" role="alert">{selectionError}</p>}
                <div className="movie-choice-actions">
                  <button
                    className="movie-choice-primary"
                    type="button"
                    autoFocus
                    disabled={isSavingWishlist}
                    onClick={addToWishlist}
                  >
                    {isSavingWishlist ? 'Adding…' : 'Add to wishlist'}
                  </button>
                  <button
                    className="movie-choice-secondary"
                    type="button"
                    disabled={isSavingWishlist}
                    onClick={closeMovieSelection}
                  >
                    No thanks
                  </button>
                </div>
              </>
            )}

            {selectionStep === 'confirmation' && (
              <>
                <p className="movie-choice-eyebrow">YOUR WISHLIST</p>
                <h2 id="movie-choice-title">Wishlist updated</h2>
                <p className="movie-choice-message" role="status">{selectionMessage}</p>
                <button
                  className="movie-choice-primary"
                  type="button"
                  autoFocus
                  onClick={closeMovieSelection}
                >
                  Back to movies
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}