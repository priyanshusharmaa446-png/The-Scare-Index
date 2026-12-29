import { useState } from 'react';
import CatalogSelectionDialog from './catalogSelectionDialog';
import MovieCard from './moviecard';
import useCatalogData, { INITIAL_VISIBLE_COUNT } from '../hooks/useCatalogData';

export default function CatalogSection({
  mediaType,
  mediaLabel,
  user,
  searchQuery,
  searchVersion,
  onMovieSelect,
  fillInitialCatalog = false,
}) {
  const [selectedEntry, setSelectedEntry] = useState(null);
  const {
    error,
    hasMoreResults,
    isLoading,
    isLoadingMore,
    isSearchingCatalog,
    loadMore,
    loadMoreError,
    normalizedQuery,
    renderedEntries,
    searchError,
    searchMatches,
    selectSearchResult,
    selectedSearchResult,
    totalEntries,
  } = useCatalogData({
    mediaType,
    searchQuery,
    searchVersion,
    fillInitialCatalog,
  });
  const isMovieCatalog = mediaType === 'movies';
  const mediaPlural = isMovieCatalog ? 'movies' : 'series';
  const pageTitle = isMovieCatalog ? 'Movies' : 'Series';
  const resultLabel = isMovieCatalog
    ? (searchMatches.length === 1 ? 'movie' : 'movies')
    : (searchMatches.length === 1 ? 'entry' : 'entries');
  const showPartialCardsDuringLoad = fillInitialCatalog;

  return (
    <main className="catalog-page">
      <section className="catalog-content" aria-labelledby={`${mediaType}-title`}>
        <div className="catalog-intro">
          <p className="catalog-eyebrow">THE SCARE INDEX</p>
          <h1 className="catalog-title" id={`${mediaType}-title`}>{pageTitle}</h1>
          <p className="catalog-description">
            Browse the {mediaPlural} in the collection.
          </p>
        </div>

        {isLoading && (
          <p className="catalog-status" role="status">
            {showPartialCardsDuringLoad && totalEntries > 0
              ? `Loading movies… ${Math.min(totalEntries, INITIAL_VISIBLE_COUNT)} of ${INITIAL_VISIBLE_COUNT} ready`
              : `Loading ${mediaPlural}…`}
          </p>
        )}
        {!isLoading && error && <p className="catalog-error" role="alert">{error}</p>}
        {!isLoading && !error && !normalizedQuery && totalEntries === 0 && (
          <p className="catalog-status">No {mediaPlural} are available yet.</p>
        )}
        {!isLoading && !error && normalizedQuery && isSearchingCatalog && (
          <p className="catalog-status" role="status">
            Searching the full {mediaLabel} catalog…
          </p>
        )}
        {!isLoading && !error && searchError && (
          <p className="catalog-error" role="alert">{searchError}</p>
        )}
        {!isLoading && !error && normalizedQuery && !isSearchingCatalog && !searchError && searchMatches.length === 0 && (
          <p className="catalog-search-status" role="status">
            No {mediaLabel} titles match “{searchQuery}”.
          </p>
        )}
        {!isLoading && !error && normalizedQuery && !isSearchingCatalog && searchMatches.length > 0 && (
          <p className="catalog-search-status" role="status">
            {searchMatches.length} {resultLabel} found.
          </p>
        )}

        {!isLoading && !error && normalizedQuery && !isSearchingCatalog && searchMatches.length > 0 && (
          <section className="catalog-search-results" aria-label={`${pageTitle} search matches`}>
            <h2 className="catalog-search-results__title">Search matches</h2>
            <ul className="catalog-search-results__list">
              {searchMatches.map((entry) => {
                const resultId = `${entry.media_type}-${entry.tmdb_id}`;
                return (
                  <li key={resultId}>
                    <button
                      className="catalog-search-results__button"
                      type="button"
                      aria-pressed={selectedSearchResult === resultId}
                      onClick={() => selectSearchResult(resultId)}
                    >
                      {entry.title}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {(!isLoading || showPartialCardsDuringLoad) && !error && renderedEntries.length > 0 && (
          <div className="movie-grid">
            {renderedEntries.map((entry) => {
              const cardKey = `${entry.media_type}-${entry.tmdb_id}`;
              return (
                <MovieCard
                  key={cardKey}
                  cardId={`catalog-card-${cardKey}`}
                  title={entry.title}
                  image={entry.picture.url}
                  rating={typeof entry.imdb_rating === 'number' ? `${entry.imdb_rating}/10` : ''}
                  tsiScore={entry.tsi_score}
                  tsiRatingCount={entry.tsi_rating_count}
                  tmdbId={entry.tmdb_id}
                  mediaType={entry.media_type}
                  isHighlighted={selectedSearchResult === cardKey}
                  onClick={(title, media) => setSelectedEntry({ title, media })}
                />
              );
            })}
          </div>
        )}

        {!isLoading && !error && hasMoreResults && (
          <div className="catalog-load-more">
            {loadMoreError && <p className="catalog-error" role="alert">{loadMoreError}</p>}
            <button
              className="catalog-load-more__button"
              type="button"
              disabled={isLoadingMore || isSearchingCatalog}
              onClick={loadMore}
            >
              {isSearchingCatalog
                ? 'Searching…'
                : searchError
                  ? 'Retry full search'
                  : isLoadingMore
                    ? 'Loading…'
                    : fillInitialCatalog && totalEntries < INITIAL_VISIBLE_COUNT && loadMoreError
                      ? 'Retry loading movies'
                      : 'Load more'}
            </button>
          </div>
        )}
      </section>

      {selectedEntry && (
        <CatalogSelectionDialog
          title={selectedEntry.title}
          media={selectedEntry.media}
          mediaLabel={mediaLabel}
          user={user}
          onClose={() => setSelectedEntry(null)}
          onMovieSelect={onMovieSelect}
        />
      )}
    </main>
  );
}
