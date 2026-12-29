import { useEffect, useState } from 'react';
import { appendCatalogPage, fetchCatalogPage } from '../components/tmdbCatalog';

export const INITIAL_VISIBLE_COUNT = 20;
const VISIBLE_COUNT_INCREMENT = 10;

export default function useCatalogData({
  mediaType,
  searchQuery,
  searchVersion,
  fillInitialCatalog = false,
}) {
  const [entries, setEntries] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [visibleState, setVisibleState] = useState({
    searchVersion,
    count: INITIAL_VISIBLE_COUNT,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [loadMoreErrorState, setLoadMoreErrorState] = useState({ searchVersion, message: '' });
  const [searchErrorState, setSearchErrorState] = useState({ searchVersion, message: '' });
  const [selectedSearchResultState, setSelectedSearchResultState] = useState({
    searchVersion,
    resultId: '',
  });

  const visibleCount = visibleState.searchVersion === searchVersion
    ? visibleState.count
    : INITIAL_VISIBLE_COUNT;
  const loadMoreError = loadMoreErrorState.searchVersion === searchVersion
    ? loadMoreErrorState.message
    : '';
  const searchError = searchErrorState.searchVersion === searchVersion
    ? searchErrorState.message
    : '';
  const selectedSearchResult = selectedSearchResultState.searchVersion === searchVersion
    ? selectedSearchResultState.resultId
    : '';
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearchingCatalog = Boolean(
    normalizedQuery && !isLoading && page < totalPages && !searchError,
  );

  useEffect(() => {
    const controller = new AbortController();

    async function loadInitialCatalog() {
      let firstPageLoaded = false;
      let allEntries = [];
      let currentPage = 0;
      let currentTotalPages = 1;

      try {
        do {
          const data = await fetchCatalogPage(mediaType, currentPage + 1, controller.signal);
          if (data.page <= currentPage) {
            throw new Error(`The ${mediaType} service did not advance to the next page.`);
          }

          firstPageLoaded = true;
          allEntries = appendCatalogPage(allEntries, data.results);
          currentPage = data.page;
          currentTotalPages = data.totalPages;
          setEntries(allEntries);
          setPage(currentPage);
          setTotalPages(currentTotalPages);
        } while (
          fillInitialCatalog &&
          allEntries.length < INITIAL_VISIBLE_COUNT &&
          currentPage < currentTotalPages &&
          !controller.signal.aborted
        );
      } catch (fetchError) {
        if (!controller.signal.aborted) {
          const message = fetchError instanceof Error
            ? fetchError.message
            : `Unable to load ${mediaType}.`;
          if (firstPageLoaded) {
            setLoadMoreErrorState((current) => ({ ...current, message }));
          } else {
            setError(message);
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    loadInitialCatalog();
    return () => controller.abort();
  }, [mediaType, fillInitialCatalog]);

  useEffect(() => {
    const query = searchQuery.trim();
    const controller = new AbortController();

    if (!query || isLoading || page >= totalPages || searchError) {
      return () => controller.abort();
    }

    async function loadCatalogForSearch() {
      let allEntries = entries;
      let currentPage = page;
      let currentTotalPages = totalPages;

      try {
        while (currentPage < currentTotalPages && !controller.signal.aborted) {
          const data = await fetchCatalogPage(mediaType, currentPage + 1, controller.signal);
          if (data.page <= currentPage) {
            throw new Error(`The ${mediaType} service did not advance to the next page.`);
          }

          allEntries = appendCatalogPage(allEntries, data.results);
          currentPage = data.page;
          currentTotalPages = data.totalPages;
        }

        if (!controller.signal.aborted) {
          setEntries(allEntries);
          setPage(currentPage);
          setTotalPages(currentTotalPages);
        }
      } catch (fetchError) {
        if (!controller.signal.aborted) {
          setSearchErrorState({
            searchVersion,
            message: fetchError instanceof Error
              ? fetchError.message
              : `Unable to search the full ${mediaType === 'movies' ? 'movie' : 'series'} catalog.`,
          });
        }
      }
    }

    loadCatalogForSearch();
    return () => controller.abort();
  }, [
    entries,
    isLoading,
    mediaType,
    page,
    searchError,
    searchQuery,
    searchVersion,
    totalPages,
  ]);

  const searchMatches = normalizedQuery
    ? entries.filter((entry) => entry.title.toLowerCase().includes(normalizedQuery))
    : [];
  const catalogResults = normalizedQuery ? searchMatches : entries;
  const visibleEntries = catalogResults.slice(0, visibleCount);
  const selectedEntry = searchMatches.find(
    (entry) => `${entry.media_type}-${entry.tmdb_id}` === selectedSearchResult,
  );
  const renderedEntries = selectedEntry &&
    !visibleEntries.some((entry) => (
      `${entry.media_type}-${entry.tmdb_id}` === selectedSearchResult
    ))
    ? [...visibleEntries, selectedEntry]
    : visibleEntries;
  const hasMoreResults = visibleCount < catalogResults.length || page < totalPages;

  useEffect(() => {
    if (!selectedSearchResult) return undefined;

    const frameId = window.requestAnimationFrame(() => {
      document
        .getElementById(`catalog-card-${selectedSearchResult}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [renderedEntries.length, selectedSearchResult, visibleCount]);

  const selectSearchResult = (resultId) => {
    setSelectedSearchResultState({ searchVersion, resultId });
  };

  const loadMore = async () => {
    if (isLoadingMore || isSearchingCatalog) return;
    if (normalizedQuery && searchError) {
      setSearchErrorState({ searchVersion, message: '' });
      return;
    }

    setIsLoadingMore(true);
    setLoadMoreErrorState({ searchVersion, message: '' });
    try {
      const shouldFinishInitialLoad = fillInitialCatalog && entries.length < INITIAL_VISIBLE_COUNT;
      const nextVisibleCount = shouldFinishInitialLoad
        ? INITIAL_VISIBLE_COUNT
        : visibleCount + VISIBLE_COUNT_INCREMENT;
      let allEntries = entries;
      let currentPage = page;
      let currentTotalPages = totalPages;

      while (allEntries.length < nextVisibleCount && currentPage < currentTotalPages) {
        const data = await fetchCatalogPage(mediaType, currentPage + 1);
        if (data.page <= currentPage) {
          throw new Error(`The ${mediaType} service did not advance to the next page.`);
        }

        allEntries = appendCatalogPage(allEntries, data.results);
        currentPage = data.page;
        currentTotalPages = data.totalPages;
      }

      setEntries(allEntries);
      setPage(currentPage);
      setTotalPages(currentTotalPages);
      setVisibleState({ searchVersion, count: nextVisibleCount });
    } catch (fetchError) {
      setLoadMoreErrorState({
        searchVersion,
        message: fetchError instanceof Error
          ? fetchError.message
          : `Unable to load more ${mediaType}.`,
      });
    } finally {
      setIsLoadingMore(false);
    }
  };

  return {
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
    totalEntries: entries.length,
  };
}
