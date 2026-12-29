import HttpError from '../lib/httpError.js';
import { loadMovies, loadTmdbRatings } from './dataStore.js';

let tvHorrorKeywordIdPromise = null;

async function requestTmdb(path, query, accessToken) {
  let response;
  try {
    response = await fetch(`https://api.themoviedb.org/3${path}?${query.toString()}`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
    });
  } catch {
    throw new HttpError(502, 'Unable to connect to TMDB.');
  }

  if (!response.ok) {
    throw new HttpError(502, `TMDB request failed with status ${response.status}.`);
  }

  try {
    return await response.json();
  } catch {
    throw new HttpError(502, 'TMDB returned an invalid response.');
  }
}

async function findTvKeywordId(keyword, accessToken) {
  const query = new URLSearchParams({ query: keyword, page: '1' });
  const payload = await requestTmdb('/search/keyword', query, accessToken);
  if (!Array.isArray(payload?.results)) {
    throw new HttpError(502, 'TMDB returned invalid TV keyword data.');
  }

  const match = payload.results.find((result) => (
    typeof result?.name === 'string' &&
    result.name.toLowerCase() === keyword
  ));
  if (!Number.isSafeInteger(match?.id)) {
    throw new HttpError(502, `TMDB has no matching ${keyword} TV keyword.`);
  }

  return match.id;
}

async function getTvHorrorKeywordId(accessToken) {
  if (!tvHorrorKeywordIdPromise) {
    tvHorrorKeywordIdPromise = findTvKeywordId('horror', accessToken).catch((error) => {
      tvHorrorKeywordIdPromise = null;
      throw error;
    });
  }

  return tvHorrorKeywordIdPromise;
}

function normalizeCatalogTitle(title) {
  return title.replace(/\s*\(\d{4}\)\s*$/, '').trim().toLowerCase();
}

function findLocalTmdbMatch(movies, tmdbEntry, mediaType, releaseDate) {
  const normalizedTitle = normalizeCatalogTitle(tmdbEntry);
  const releaseYear = typeof releaseDate === 'string' ? releaseDate.slice(0, 4) : '';
  return movies.find((movie) => {
    if (movie.type !== mediaType || normalizeCatalogTitle(movie.title) !== normalizedTitle) {
      return false;
    }

    const localYear = movie.title.match(/\((\d{4})\)\s*$/)?.[1];
    return !localYear || !releaseYear || localYear === releaseYear;
  });
}

export async function fetchTmdbCatalog(mediaType, page) {
  const accessToken = process.env.TMDB_ACCESS_TOKEN?.trim();
  if (!accessToken) {
    throw new HttpError(503, 'TMDB access is not configured. Set TMDB_ACCESS_TOKEN in Backend/.env.');
  }

  const query = new URLSearchParams({
    include_adult: 'false',
    sort_by: 'popularity.desc',
    page: String(page),
  });
  let endpoint;

  if (mediaType === 'movies') {
    endpoint = '/discover/movie';
    query.set('with_genres', '27');
  } else {
    endpoint = '/discover/tv';
    const horrorKeywordId = await getTvHorrorKeywordId(accessToken);
    query.set('with_keywords', String(horrorKeywordId));
  }

  const payload = await requestTmdb(endpoint, query, accessToken);
  if (!payload || !Array.isArray(payload.results)) {
    throw new HttpError(502, 'TMDB returned an invalid movie response.');
  }

  const localMovies = await loadMovies();
  const tmdbRatings = await loadTmdbRatings();
  const posterBaseUrl = 'https://image.tmdb.org/t/p/w500';
  const backdropBaseUrl = 'https://image.tmdb.org/t/p/w1280';
  const results = payload.results
    .filter((entry) => (
      entry &&
      Number.isSafeInteger(entry.id) &&
      typeof (mediaType === 'movies' ? entry.title : entry.name) === 'string' &&
      typeof entry.poster_path === 'string' &&
      entry.poster_path.trim().length > 0 &&
      (
        mediaType !== 'movies' ||
        (
          Array.isArray(entry.genre_ids) &&
          entry.genre_ids.some((genreId) => genreId === 27)
        )
      )
    ))
    .map((entry) => {
      const tmdbTitle = mediaType === 'movies' ? entry.title : entry.name;
      const releaseDate = mediaType === 'movies' ? entry.release_date : entry.first_air_date;
      const localMovie = findLocalTmdbMatch(localMovies, tmdbTitle, mediaType, releaseDate);
      const savedRating = tmdbRatings.find((record) => (
        record.tmdbId === entry.id &&
        record.mediaType === mediaType
      ));

      return {
        id: entry.id,
        tmdb_id: entry.id,
        media_type: mediaType,
        type: mediaType,
        title: localMovie?.title ?? tmdbTitle,
        overview: typeof entry.overview === 'string' ? entry.overview : '',
        release_date: typeof releaseDate === 'string' ? releaseDate : '',
        poster_url: `${posterBaseUrl}/${entry.poster_path.replace(/^\/+/, '')}`,
        backdrop_url: typeof entry.backdrop_path === 'string' && entry.backdrop_path.trim()
          ? `${backdropBaseUrl}/${entry.backdrop_path.replace(/^\/+/, '')}`
          : null,
        vote_average: Number.isFinite(entry.vote_average) ? entry.vote_average : null,
        vote_count: Number.isSafeInteger(entry.vote_count) && entry.vote_count >= 0
          ? entry.vote_count
          : 0,
        imdb_rating: localMovie?.imdb_rating ?? null,
        tsi_score: localMovie ? localMovie.tsi_score ?? null : savedRating?.tsi_score ?? null,
        tsi_rating_count: localMovie
          ? localMovie.tsi_rating_count ?? 0
          : savedRating?.tsi_rating_count ?? 0,
      };
    });

  return {
    page: Number.isSafeInteger(payload.page) ? payload.page : page,
    total_pages: Number.isSafeInteger(payload.total_pages) ? payload.total_pages : page,
    total_results: Number.isSafeInteger(payload.total_results) ? payload.total_results : results.length,
    results,
  };
}
