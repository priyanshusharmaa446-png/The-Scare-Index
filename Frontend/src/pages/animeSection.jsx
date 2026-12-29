import { useEffect, useState } from 'react';
import MovieCard from '../components/moviecard';
import './home.css';

export default function AnimeSection({ user, searchQuery, onMovieSelect }) {
  const [anime, setAnime] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTitle, setSelectedTitle] = useState(null);
  const [selectionStep, setSelectionStep] = useState('watched');
  const [isSavingWishlist, setIsSavingWishlist] = useState(false);
  const [selectionMessage, setSelectionMessage] = useState('');
  const [selectionError, setSelectionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function fetchAnime() {
      try {
        const response = await fetch('/api/movies', { signal: controller.signal });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Unable to load anime.');
        }
        if (!Array.isArray(data)) {
          throw new Error('The movies service returned an invalid response.');
        }

        setAnime(data.filter((entry) => entry && entry.type === 'anime'));
      } catch (fetchError) {
        if (!controller.signal.aborted) {
          setError(fetchError instanceof Error ? fetchError.message : 'Unable to load anime.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchAnime();
    return () => controller.abort();
  }, []);

  const normalizedQuery = searchQuery.toLowerCase();
  const matchingAnimeCount = normalizedQuery
    ? anime.filter((entry) => entry.title.toLowerCase().includes(normalizedQuery)).length
    : 0;

  const startMovieSelection = (title) => {
    setSelectedTitle(title);
    setSelectionStep('watched');
    setSelectionMessage('');
    setSelectionError('');
  };

  const closeMovieSelection = () => {
    if (isSavingWishlist) return;
    setSelectedTitle(null);
    setSelectionMessage('');
    setSelectionError('');
  };

  const handleWatched = () => {
    const title = selectedTitle;
    closeMovieSelection();
    if (title) onMovieSelect(title);
  };

  const addToWishlist = async () => {
    if (!selectedTitle) return;

    setIsSavingWishlist(true);
    setSelectionError('');
    try {
      const response = await fetch('/api/profile/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: user.email, title: selectedTitle }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Unable to update your wishlist.');
      }
      if (typeof result.added !== 'boolean') {
        throw new Error('The wishlist service returned an invalid response.');
      }

      setSelectionMessage(result.added
        ? `${selectedTitle} was added to your wishlist.`
        : `${selectedTitle} is already in your wishlist.`);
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
      <section className="catalog-content" aria-labelledby="anime-title">
        <div className="catalog-intro">
          <p className="catalog-eyebrow">THE SCARE INDEX</p>
          <h1 className="catalog-title" id="anime-title">Anime</h1>
          <p className="catalog-description">Browse the anime in the collection.</p>
        </div>

        {isLoading && <p className="catalog-status" role="status">Loading anime…</p>}
        {!isLoading && error && <p className="catalog-error" role="alert">{error}</p>}
        {!isLoading && !error && anime.length === 0 && (
          <p className="catalog-status">No anime entries are available yet.</p>
        )}
        {!isLoading && !error && normalizedQuery && matchingAnimeCount === 0 && anime.length > 0 && (
          <p className="catalog-search-status" role="status">
            No anime titles match “{searchQuery}”. The cards are blurred.
          </p>
        )}
        {!isLoading && !error && normalizedQuery && matchingAnimeCount > 0 && (
          <p className="catalog-search-status" role="status">
            {matchingAnimeCount} {matchingAnimeCount === 1 ? 'entry' : 'entries'} found.
          </p>
        )}

        {!isLoading && !error && anime.length > 0 && (
          <div className="movie-grid">
            {anime.map((entry) => {
              const matches = entry.title.toLowerCase().includes(normalizedQuery);
              return (
                <MovieCard
                  key={entry.title}
                  title={entry.title}
                  image={entry.picture.url}
                  rating={`${entry.imdb_rating}/10`}
                  tsiScore={entry.tsi_score}
                  tsiRatingCount={entry.tsi_rating_count}
                  isHighlighted={Boolean(normalizedQuery) && matches}
                  isDimmed={Boolean(normalizedQuery) && !matches}
                  onClick={startMovieSelection}
                />
              );
            })}
          </div>
        )}
      </section>

      {selectedTitle && (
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
            aria-labelledby="anime-choice-title"
            onKeyDown={(event) => {
              if (event.key === 'Escape') closeMovieSelection();
            }}
          >
            {selectionStep === 'watched' && (
              <>
                <p className="movie-choice-eyebrow">ANIME SELECTION</p>
                <h2 id="anime-choice-title">Have you watched this anime?</h2>
                <p className="movie-choice-title">{selectedTitle}</p>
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
                <h2 id="anime-choice-title">Would you like to add it to your wishlist?</h2>
                <p className="movie-choice-title">{selectedTitle}</p>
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
                <h2 id="anime-choice-title">Wishlist updated</h2>
                <p className="movie-choice-message" role="status">{selectionMessage}</p>
                <button
                  className="movie-choice-primary"
                  type="button"
                  autoFocus
                  onClick={closeMovieSelection}
                >
                  Back to anime
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
