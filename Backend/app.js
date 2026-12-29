import express from 'express';
import HttpError from './lib/httpError.js';
import authRoutes from './routes/authRoutes.js';
import catalogRoutes from './routes/catalogRoutes.js';
import movieRoutes from './routes/movieRoutes.js';
import profileRoutes from './routes/profileRoutes.js';
import { allowedFrontendOrigins } from './config.js';
import { loadQuestions } from './services/dataStore.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.disable('etag');
  app.use((request, response, next) => {
    const origin = request.get('Origin');
    if (origin && allowedFrontendOrigins.has(origin)) {
      response.set('Access-Control-Allow-Origin', origin);
      response.set('Access-Control-Allow-Credentials', 'true');
      response.set('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
      response.set('Access-Control-Allow-Headers', 'Content-Type');
      response.vary('Origin');

      if (request.method === 'OPTIONS') {
        response.sendStatus(204);
        return;
      }
    }

    next();
  });
  app.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/health', (request, response) => {
    response.json({ status: 'ok' });
  });
  app.get('/api/questions', async (request, response) => {
    response.json(await loadQuestions());
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/tmdb', catalogRoutes);
  app.use('/api/movies', movieRoutes);
  app.use('/api/profile', profileRoutes);

  app.use((request, response) => {
    response.status(404).json({ error: 'Not found.' });
  });

  app.use((error, request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof HttpError) {
      response.status(error.status).json({ ...error.details, error: error.message });
      return;
    }

    if (error.type === 'entity.too.large') {
      response.status(413).json({ error: 'Request body is too large.' });
      return;
    }

    if (error.type === 'entity.parse.failed') {
      response.status(400).json({ error: 'Please provide valid JSON.' });
      return;
    }

    if (error instanceof URIError) {
      response.status(400).json({ error: 'The movie title in the request is invalid.' });
      return;
    }

    console.error('API request failed:', error);
    response.status(500).json({ error: 'Unable to process your request right now.' });
  });

  return app;
}

export default createApp();
