import { Router } from 'express';
import HttpError from '../lib/httpError.js';
import { parseJsonBody, requireJsonObject } from '../lib/requestBody.js';
import { requireSessionUser } from '../services/sessionService.js';
import {
  getMovieRatingStatus,
  parseTmdbIdentity,
  saveMovieRating,
} from '../services/ratingService.js';
import { loadMovies } from '../services/dataStore.js';

const router = Router();

router.get('/', async (request, response) => {
  const movies = await loadMovies();
  response.json(movies.map((movie) => {
    const publicMovie = { ...movie };
    delete publicMovie.tsi_user_ratings;
    return publicMovie;
  }));
});

router.get('/:title/ratings', async (request, response) => {
  const userEmail = requireSessionUser(request).email;
  const identity = parseTmdbIdentity(request.query.tmdbId, request.query.mediaType);
  response.json(await getMovieRatingStatus(request.params.title, userEmail, identity));
});

router.post('/:title/ratings', parseJsonBody, async (request, response) => {
  const body = requireJsonObject(request);
  if (!body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)) {
    throw new HttpError(400, 'Submit answers to all five rating questions.');
  }

  const userEmail = requireSessionUser(request).email;
  const identity = parseTmdbIdentity(body.tmdbId, body.mediaType);

  try {
    response.json(await saveMovieRating(request.params.title, userEmail, body.answers, identity));
  } catch (error) {
    if (error instanceof HttpError) throw error;

    console.error('Unable to save movie rating:', error);
    throw new HttpError(500, 'Unable to save this rating. No community score was updated.');
  }
});

export default router;
