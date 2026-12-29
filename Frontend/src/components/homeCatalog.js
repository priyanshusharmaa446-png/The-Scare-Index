import { appendCatalogPage } from './tmdbCatalog.js';
import { apiFetch } from '../api.js';

const MINIMUM_FEATURED_VOTE_COUNT = 100;

export async function fetchHomeCatalog(mediaType, signal) {
  const response = await apiFetch(`/api/tmdb/${mediaType}?page=1`, { signal });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.error || `Unable to load ${mediaType}.`);
  }
  if (!payload || !Array.isArray(payload.results)) {
    throw new Error(`The ${mediaType} service returned an invalid response.`);
  }

  const entries = payload.results
    .filter((entry) => (
      entry &&
      Number.isSafeInteger(entry.tmdb_id) &&
      entry.media_type === mediaType &&
      typeof entry.title === 'string' &&
      typeof entry.poster_url === 'string' &&
      entry.poster_url.length > 0
    ))
    .map((entry) => ({
      ...entry,
      type: mediaType,
      picture: { url: entry.poster_url },
    }));

  return appendCatalogPage([], entries);
}

export function selectFeaturedMovies(movies) {
  const candidates = movies.filter((movie) => (
    Number.isFinite(movie.vote_average) &&
    Number.isFinite(movie.vote_count) &&
    movie.vote_count >= MINIMUM_FEATURED_VOTE_COUNT
  ));

  return [...candidates]
    .sort((left, right) => (
      right.vote_average - left.vote_average ||
      right.vote_count - left.vote_count
    ))
    .slice(0, 5);
}
