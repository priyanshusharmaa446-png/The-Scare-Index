import { Router } from 'express';
import HttpError from '../lib/httpError.js';
import { parseJsonBody, requireJsonObject } from '../lib/requestBody.js';
import { parseTmdbIdentity } from '../services/ratingService.js';
import { requireSessionUser } from '../services/sessionService.js';
import {
  addMovieToWishlist,
  readUserProfile,
  removeMovieFromWishlist,
} from '../services/profileService.js';

const router = Router();

router.get('/', (request, response) => {
  response.json(readUserProfile(requireSessionUser(request).email));
});

async function handleAddWishlist(request, response) {
  const body = requireJsonObject(request);
  const userEmail = requireSessionUser(request).email;
  const identity = parseTmdbIdentity(body.tmdbId, body.mediaType);
  if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
    throw new HttpError(400, 'Choose a valid movie to add to your wishlist.');
  }

  try {
    response.json(await addMovieToWishlist(userEmail, body.title.trim(), identity));
  } catch (error) {
    if (error instanceof HttpError) throw error;

    console.error('Unable to save wishlist:', error);
    throw new HttpError(500, 'Unable to save your wishlist. No change was made.');
  }
}

router.post('/wishlist', parseJsonBody, handleAddWishlist);

router.delete('/wishlist', parseJsonBody, async (request, response) => {
  const body = requireJsonObject(request);
  const userEmail = requireSessionUser(request).email;
  if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
    throw new HttpError(400, 'Choose a valid movie to remove from your wishlist.');
  }

  try {
    response.json(await removeMovieFromWishlist(userEmail, body.title.trim()));
  } catch (error) {
    if (error instanceof HttpError) throw error;

    console.error('Unable to update wishlist:', error);
    throw new HttpError(500, 'Unable to update your wishlist. No change was made.');
  }
});

export default router;
