import { apiFetch } from '../api.js';

function toMovieCardData(entry, mediaType) {
  return {
    title: entry.title,
    type: mediaType,
    imdb_rating: entry.imdb_rating,
    tsi_score: entry.tsi_score,
    tsi_rating_count: entry.tsi_rating_count,
    picture: { url: entry.poster_url },
    tmdb_id: entry.tmdb_id,
    media_type: entry.media_type,
  };
}

export async function fetchCatalogPage(mediaType, page, signal) {
  const response = await apiFetch(`/api/tmdb/${mediaType}?page=${page}`, { signal });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error || `Unable to load ${mediaType}.`);
  }
  if (
    !payload ||
    !Array.isArray(payload.results) ||
    !Number.isSafeInteger(payload.page) ||
    !Number.isSafeInteger(payload.total_pages)
  ) {
    throw new Error(`The ${mediaType} service returned an invalid response.`);
  }

  const results = payload.results
    .filter((entry) => (
      entry &&
      typeof entry.title === 'string' &&
      typeof entry.poster_url === 'string'
    ))
    .map((entry) => toMovieCardData(entry, mediaType));

  return {
    results: appendCatalogPage([], results),
    page: payload.page,
    totalPages: payload.total_pages,
  };
}

export function appendCatalogPage(currentEntries, newEntries) {
  const knownIds = new Set(
    currentEntries
      .filter((entry) => Number.isSafeInteger(entry.tmdb_id))
      .map((entry) => `${entry.media_type}:${entry.tmdb_id}`),
  );
  const knownTitles = new Set(
    currentEntries
      .filter((entry) => !Number.isSafeInteger(entry.tmdb_id))
      .map((entry) => entry.title.toLowerCase()),
  );
  const uniqueEntries = [];

  newEntries.forEach((entry) => {
    const id = Number.isSafeInteger(entry.tmdb_id)
      ? `${entry.media_type}:${entry.tmdb_id}`
      : null;
    const title = entry.title.toLowerCase();
    if ((id && knownIds.has(id)) || (!id && knownTitles.has(title))) return;

    if (id) knownIds.add(id);
    if (!id) knownTitles.add(title);
    uniqueEntries.push(entry);
  });

  return [...currentEntries, ...uniqueEntries];
}
