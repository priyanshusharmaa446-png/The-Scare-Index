import dotenv from 'dotenv';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const backendDirectory = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(backendDirectory, '.env') });

export const dataPaths = {
  users: process.env.LOGINFO_FILE || join(backendDirectory, 'Data', 'loginfo.json'),
  movies: process.env.MOVIES_FILE || join(backendDirectory, 'Data', 'movies.json'),
  tmdbRatings: process.env.TMDB_RATINGS_FILE ||
    join(backendDirectory, 'Data', 'tmdb_tsi_ratings.json'),
  questions: join(backendDirectory, 'Data', 'questions.json'),
};

export const port = Number(process.env.PORT) || 3002;
export const maxRequestBytes = 16 * 1024;
export const sessionSecret = process.env.SESSION_SECRET;
export const allowedFrontendOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  ...(process.env.FRONTEND_ORIGINS || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
]);
