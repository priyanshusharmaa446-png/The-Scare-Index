import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { dataPaths } from '../config.js';

let users = [];
let pendingUserSave = Promise.resolve();

export async function loadUsers() {
  await mkdir(dirname(dataPaths.users), { recursive: true });

  try {
    const contents = await readFile(dataPaths.users, 'utf8');
    const records = contents.trim() ? JSON.parse(contents) : [];
    if (!Array.isArray(records)) {
      throw new Error('The loginfo file must contain a JSON array.');
    }

    return records;
  } catch (error) {
    if (error.code === 'ENOENT') {
      await writeFile(dataPaths.users, '[]\n', { encoding: 'utf8', flag: 'wx' });
      return [];
    }

    throw error;
  }
}

export async function initializeUsers() {
  users = await loadUsers();
}

export function getUsers() {
  return users;
}

export function replaceUsers(nextUsers) {
  users = nextUsers;
}

export function persistUsers() {
  const contents = `${JSON.stringify(users, null, 2)}\n`;
  const temporaryPath = `${dataPaths.users}.${process.pid}.tmp`;
  const save = pendingUserSave.then(async () => {
    await writeFile(temporaryPath, contents, 'utf8');
    await rename(temporaryPath, dataPaths.users);
  });

  pendingUserSave = save.catch(() => {});
  return save;
}

export async function loadMovies() {
  const contents = await readFile(dataPaths.movies, 'utf8');
  const records = JSON.parse(contents);

  if (
    !Array.isArray(records) ||
    records.some((movie) =>
      !movie ||
      typeof movie.title !== 'string' ||
      typeof movie.imdb_rating !== 'number' ||
      !Number.isFinite(movie.imdb_rating) ||
      typeof movie.picture?.url !== 'string'
    )
  ) {
    throw new Error('The movies file must contain movies with a title, rating, and picture URL.');
  }

  return records;
}

export async function loadTmdbRatings() {
  await mkdir(dirname(dataPaths.tmdbRatings), { recursive: true });

  try {
    const contents = await readFile(dataPaths.tmdbRatings, 'utf8');
    const records = contents.trim() ? JSON.parse(contents) : [];
    if (
      !Array.isArray(records) ||
      records.some((record) => (
        !record ||
        !Number.isSafeInteger(record.tmdbId) ||
        !['movies', 'series'].includes(record.mediaType) ||
        typeof record.title !== 'string' ||
        !Number.isFinite(record.tsi_score) ||
        !Number.isSafeInteger(record.tsi_rating_count) ||
        !Array.isArray(record.tsi_user_ratings)
      ))
    ) {
      throw new Error('The TMDB TSI ratings file contains invalid data.');
    }

    return records;
  } catch (error) {
    if (error.code === 'ENOENT') {
      await writeFile(dataPaths.tmdbRatings, '[]\n', { encoding: 'utf8', flag: 'wx' });
      return [];
    }

    throw error;
  }
}

export async function loadQuestions() {
  const contents = await readFile(dataPaths.questions, 'utf8');
  const data = JSON.parse(contents);

  if (!data || typeof data !== 'object' || !data.ratingScale || !Array.isArray(data.questions)) {
    throw new Error('The questions file must contain a rating scale and questions array.');
  }

  return data;
}

export async function persistMovies(movies) {
  const contents = `${JSON.stringify(movies, null, 2)}\n`;
  const temporaryPath = `${dataPaths.movies}.${process.pid}.tmp`;
  await writeFile(temporaryPath, contents, 'utf8');
  await rename(temporaryPath, dataPaths.movies);
}

export async function persistTmdbRatings(records) {
  const contents = `${JSON.stringify(records, null, 2)}\n`;
  const temporaryPath = `${dataPaths.tmdbRatings}.${process.pid}.tmp`;
  await writeFile(temporaryPath, contents, 'utf8');
  await rename(temporaryPath, dataPaths.tmdbRatings);
}
