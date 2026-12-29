import { Router } from 'express';
import HttpError from '../lib/httpError.js';
import { fetchTmdbCatalog } from '../services/catalogService.js';

const router = Router();

async function sendCatalog(request, response, mediaType) {
  const pageQuery = request.query.page;
  const pageValue = (Array.isArray(pageQuery) ? pageQuery[0] : pageQuery) || '1';
  const page = Number(pageValue);
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new HttpError(400, 'Page must be a positive whole number.');
  }

  const catalog = await fetchTmdbCatalog(mediaType, page);
  if (mediaType === 'movies' && request.query.page === undefined) {
    response.json(catalog.results);
    return;
  }

  response.json(catalog);
}

router.get('/movies', (request, response) => sendCatalog(request, response, 'movies'));
router.get('/series', (request, response) => sendCatalog(request, response, 'series'));

export default router;
