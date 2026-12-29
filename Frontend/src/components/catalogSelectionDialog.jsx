import { useState } from 'react';
import { apiFetch } from '../api.js';

export default function CatalogSelectionDialog({
  title,
  media,
  mediaLabel,
  user,
  onClose,
  onMovieSelect,
}) {
  const [step, setStep] = useState('watched');
  const [isSavingWishlist, setIsSavingWishlist] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const close = () => {
    if (isSavingWishlist) return;
    onClose();
  };

  const handleWatched = () => {
    onClose();
    onMovieSelect(title, media);
  };

  const addToWishlist = async () => {
    setIsSavingWishlist(true);
    setError('');

    try {
      const response = await apiFetch('/api/profile/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userEmail: user.email,
          title,
          ...(media ?? {}),
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Unable to update your wishlist.');
      }
      if (typeof result.added !== 'boolean') {
        throw new Error('The wishlist service returned an invalid response.');
      }

      setMessage(result.added
        ? `${title} was added to your wishlist.`
        : `${title} is already in your wishlist.`);
      setStep('confirmation');
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : 'Unable to update your wishlist.',
      );
    } finally {
      setIsSavingWishlist(false);
    }
  };

  return (
    <div
      className="movie-choice-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <section
        className="movie-choice-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="catalog-choice-title"
        onKeyDown={(event) => {
          if (event.key === 'Escape') close();
        }}
      >
        {step === 'watched' && (
          <>
            <p className="movie-choice-eyebrow">{mediaLabel.toUpperCase()} SELECTION</p>
            <h2 id="catalog-choice-title">Have you watched this {mediaLabel}?</h2>
            <p className="movie-choice-title">{title}</p>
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
                onClick={() => setStep('wishlist')}
              >
                No
              </button>
            </div>
          </>
        )}

        {step === 'wishlist' && (
          <>
            <p className="movie-choice-eyebrow">YOUR WISHLIST</p>
            <h2 id="catalog-choice-title">Would you like to add it to your wishlist?</h2>
            <p className="movie-choice-title">{title}</p>
            {error && <p className="movie-choice-error" role="alert">{error}</p>}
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
                onClick={close}
              >
                No thanks
              </button>
            </div>
          </>
        )}

        {step === 'confirmation' && (
          <>
            <p className="movie-choice-eyebrow">YOUR WISHLIST</p>
            <h2 id="catalog-choice-title">Wishlist updated</h2>
            <p className="movie-choice-message" role="status">{message}</p>
            <button
              className="movie-choice-primary"
              type="button"
              autoFocus
              onClick={close}
            >
              Back to {mediaLabel}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
