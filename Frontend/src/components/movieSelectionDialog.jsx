export default function MovieSelectionDialog({
  selectedMovie,
  mediaLabel = 'movie',
  selectionStep,
  isSavingWishlist,
  selectionMessage,
  selectionError,
  onClose,
  onWatched,
  onChooseWishlist,
  onAddToWishlist,
}) {
  if (!selectedMovie) return null;

  return (
    <div
      className="movie-choice-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="movie-choice-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="movie-choice-title"
        onKeyDown={(event) => {
          if (event.key === 'Escape') onClose();
        }}
      >
        {selectionStep === 'watched' && (
          <>
            <p className="movie-choice-eyebrow">{mediaLabel.toUpperCase()} SELECTION</p>
            <h2 id="movie-choice-title">Have you watched this {mediaLabel}?</h2>
            <p className="movie-choice-title">{selectedMovie}</p>
            <div className="movie-choice-actions">
              <button
                className="movie-choice-primary"
                type="button"
                autoFocus
                onClick={onWatched}
              >
                Yes
              </button>
              <button
                className="movie-choice-secondary"
                type="button"
                onClick={onChooseWishlist}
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
                onClick={onAddToWishlist}
              >
                {isSavingWishlist ? 'Adding…' : 'Add to wishlist'}
              </button>
              <button
                className="movie-choice-secondary"
                type="button"
                disabled={isSavingWishlist}
                onClick={onClose}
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
              onClick={onClose}
            >
              Back to {mediaLabel}
            </button>
          </>
        )}
      </section>
    </div>
  );
}
