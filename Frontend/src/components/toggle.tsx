import { useState } from 'react';

type ToggleProps = {
  title: string;
  tsiScore?: number | null;
};

export default function Toggle({ title, tsiScore }: ToggleProps) {
  const isActive = true;
  const hasScore = typeof tsiScore === 'number' && Number.isFinite(tsiScore);
  const scoreLabel = hasScore ? `${Math.round(tsiScore)}% TSI` : 'Not rated';
  const accessibleLabel = isActive
    ? `${title}: ${scoreLabel} : ''}. Hide TSI score.`
    : `Show ${title} community TSI score`;

  return (
    <button
      className="movie-card__tsi-toggle"
      type="button"
      aria-label={accessibleLabel}
      aria-pressed={isActive}
    >
      <span>{isActive ? scoreLabel : 'TSI'}</span>
    </button>
  );
}