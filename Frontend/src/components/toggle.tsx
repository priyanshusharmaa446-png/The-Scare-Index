type ToggleProps = {
  title: string;
  tsiScore?: number | null;
  tsiRatingCount?: number | null;
};

export default function Toggle({ title, tsiScore, tsiRatingCount }: ToggleProps) {
  const isActive = true;
  const hasScore = typeof tsiScore === 'number' && Number.isFinite(tsiScore);
  const ratingCount = typeof tsiRatingCount === 'number' &&
    Number.isSafeInteger(tsiRatingCount) &&
    tsiRatingCount > 0
    ? tsiRatingCount
    : null;
  const scoreLabel = hasScore ? `${Math.round(tsiScore)}% TSI` : 'Not rated';
  const ratingLabel = ratingCount !== null
    ? `${ratingCount} ${ratingCount === 1 ? 'rating' : 'ratings'}`
    : '';
  const accessibleLabel = `${title}: ${scoreLabel}${ratingLabel ? `, ${ratingLabel}` : ''}.`;

  return (
    <button
      className="movie-card__tsi-toggle"
      type="button"
      aria-label={accessibleLabel}
      aria-pressed={isActive}
    >
      <span>{isActive ? scoreLabel : 'TSI'}</span>
      {isActive && ratingLabel && (
        <span className="movie-card__tsi-count">{ratingLabel}</span>
      )}
    </button>
  );
}