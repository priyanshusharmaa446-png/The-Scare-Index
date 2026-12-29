import MovieCard from './moviecard';

export default function MovieCategoryRow({
  title,
  type,
  href,
  emptyMessage,
  movies,
  searchQuery,
  isLoading = false,
  error = '',
  onViewAll,
  onMovieSelect,
}) {
  const categoryMovies = movies.filter((movie) => movie.type === type);
  const matchingMovies = categoryMovies.filter((movie) => (
    movie.title.toLowerCase().includes(searchQuery)
  ));
  const otherMovies = categoryMovies.filter((movie) => (
    !movie.title.toLowerCase().includes(searchQuery)
  ));
  const rowMovies = searchQuery
    ? [...matchingMovies, ...otherMovies].slice(0, 4)
    : categoryMovies.slice(0, 4);

  const handleViewAllClick = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    event.preventDefault();
    onViewAll();
  };

  return (
    <section className="home-category" aria-labelledby={`home-category-${type}`}>
      <header className="home-category__header">
        <h2 className="home-category__title" id={`home-category-${type}`}>
          {title}
        </h2>
        <a className="home-category__view-all" href={href} onClick={handleViewAllClick}>
          View all <span aria-hidden="true">→</span>
        </a>
      </header>

      {isLoading ? (
        <p className="home-category__empty" role="status">Loading {title.toLowerCase()}…</p>
      ) : error ? (
        <p className="home-category__empty" role="alert">{error}</p>
      ) : rowMovies.length > 0 ? (
        <div className="home-category__grid">
          {rowMovies.map((movie) => {
            const matches = movie.title.toLowerCase().includes(searchQuery);
            return (
              <MovieCard
                key={movie.tmdb_id ? `${movie.type}-${movie.tmdb_id}` : movie.title}
                title={movie.title}
                image={movie.picture.url}
                rating={typeof movie.imdb_rating === 'number'
                  ? `${movie.imdb_rating}/10`
                  : ''}
                tsiScore={movie.tsi_score}
                tsiRatingCount={movie.tsi_rating_count}
                tmdbId={movie.tmdb_id}
                mediaType={movie.media_type}
                isHighlighted={Boolean(searchQuery) && matches}
                isDimmed={Boolean(searchQuery) && !matches}
                onClick={onMovieSelect}
              />
            );
          })}
        </div>
      ) : (
        <p className="home-category__empty">{emptyMessage}</p>
      )}
    </section>
  );
}
