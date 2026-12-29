import { useState } from 'react';
import Toggle from './toggle';
import './movieCard.css';

export default function MovieCard({
  title,
  image,
  rating,
  tsiScore,
  tsiRatingCount,
  isHighlighted = false,
  isDimmed = false,
  onClick,
}) {
  const [posterFailed, setPosterFailed] = useState(false);

  const cardContents = (
    <>
      {image && !posterFailed ? (
        <img
          className="movie-card__poster"
          src={image}
          alt={`${title} poster`}
          loading="lazy"
          decoding="async"
          onError={() => setPosterFailed(true)}
        />
      ) : (
        <div className="movie-card__poster-fallback" role="img" aria-label={`Poster unavailable for ${title}`}>
          <span>Poster unavailable</span>
        </div>
      )}
      <div className="movie-card__scrim" aria-hidden="true" />
      <div className="movie-card__details">
        <h2 className="movie-card__title">{title}</h2>
        <p className="movie-card__rating" aria-label={`Rating ${rating}`}>
          <span className="movie-card__star" aria-hidden="true">★</span>
          <span>{rating}</span>
        </p>
      </div>
      <Toggle title={title} tsiScore={tsiScore} />
    </>
  );

  const className = `movie-card${isHighlighted ? ' movie-card--highlighted' : ''}${isDimmed ? ' movie-card--dimmed' : ''}`;

  if (onClick) {
    return (
      <article className={className}>
        {cardContents}
        <a
          className="movie-card-link"
          href={`/movie/${encodeURIComponent(title)}`}
          aria-label={`Open review for ${title}`}
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
              return;
            }

            event.preventDefault();
            onClick(title);
          }}
        />
      </article>
    );
  }

  return <article className={className}>{cardContents}</article>;
}