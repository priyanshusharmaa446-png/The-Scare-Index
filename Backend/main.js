import { createServer } from 'node:http';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scrypt = promisify(scryptCallback);
const backendDirectory = dirname(fileURLToPath(import.meta.url));
const dataPath = process.env.LOGINFO_FILE || join(backendDirectory, 'Data', 'loginfo.json');
const moviesPath = process.env.MOVIES_FILE || join(backendDirectory, 'Data', 'movies.json');
const questionsPath = join(backendDirectory, 'Data', 'questions.json');
const port = Number(process.env.PORT) || 3002;
const maxRequestBytes = 16 * 1024;
let users = [];
let pendingSave = Promise.resolve();
let pendingMovieUpdate = Promise.resolve();
let pendingWishlistUpdate = Promise.resolve();

class HttpError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function loadUsers() {
  await mkdir(dirname(dataPath), { recursive: true });

  try {
    const contents = await readFile(dataPath, 'utf8');
    const records = contents.trim() ? JSON.parse(contents) : [];

    if (!Array.isArray(records)) {
      throw new Error('The loginfo file must contain a JSON array.');
    }

    return records;
  } catch (error) {
    if (error.code === 'ENOENT') {
      await writeFile(dataPath, '[]\n', { encoding: 'utf8', flag: 'wx' });
      return [];
    }

    throw error;
  }
}

async function loadMovies() {
  const contents = await readFile(moviesPath, 'utf8');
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

async function loadQuestions() {
  const contents = await readFile(questionsPath, 'utf8');
  const data = JSON.parse(contents);

  if (!data || typeof data !== 'object' || !data.ratingScale || !Array.isArray(data.questions)) {
    throw new Error('The questions file must contain a rating scale and questions array.');
  }

  return data;
}

function calculatePersonalScore(answers, questionData) {
  const { ratingScale, questions } = questionData;
  const validScale = ['yes', 'kinda', 'no'].every((answer) => (
    Number.isFinite(ratingScale[answer]) &&
    ratingScale[answer] >= 0 &&
    ratingScale[answer] <= 1
  ));
  const validQuestions = questions.length === 5 && questions.every((question) => (
    question &&
    typeof question.id === 'string' &&
    typeof question.prompt === 'string' &&
    Number.isFinite(question.weight) &&
    question.weight >= 0 &&
    question.required === true
  ));

  if (!validScale || !validQuestions) {
    throw new Error('The rating scale must define five valid required questions.');
  }

  const totalWeight = questions.reduce((total, question) => total + question.weight, 0);
  if (Math.abs(totalWeight - 100) >= 0.001) {
    throw new Error('The required question weights must total 100.');
  }

  const unanswered = questions.some((question) => {
    const answer = answers[question.id];
    return (
      !Object.prototype.hasOwnProperty.call(answers, question.id) ||
      typeof answer !== 'string' ||
      !Object.prototype.hasOwnProperty.call(ratingScale, answer)
    );
  });

  if (unanswered) {
    throw new HttpError(400, 'Answer all five questions using Yes, Kinda, or No.');
  }

  // Each answer contributes its rating-scale value multiplied by its question weight.
  const personalScore = questions.reduce(
    (total, question) => total + ratingScale[answers[question.id]] * question.weight,
    0,
  );

  if (!Number.isFinite(personalScore) || personalScore < 0 || personalScore > 100) {
    throw new Error('The calculated personal TSI score is outside the valid range.');
  }

  return personalScore;
}

function requireSignedInUser(emailValue) {
  if (typeof emailValue !== 'string' || !emailValue.trim()) {
    throw new HttpError(401, 'Sign in before submitting or checking a TSI rating.');
  }

  const email = normalizeEmail(emailValue);
  if (!users.some((user) => user.email === email)) {
    throw new HttpError(401, 'The signed-in account could not be verified. Please sign in again.');
  }

  return email;
}

function readUserProfile(emailValue) {
  const email = requireSignedInUser(emailValue);
  const user = users.find((record) => record.email === email);
  const wishlist = user.wishlist ?? [];

  if (!Array.isArray(wishlist) || wishlist.some((title) => typeof title !== 'string')) {
    throw new Error('The saved wishlist is invalid.');
  }

  return {
    name: user.name,
    email: user.email,
    wishlist: [...wishlist],
  };
}

async function getMovieRatingStatus(title, userEmail) {
  const movies = await loadMovies();
  const movie = movies.find((record) => record.title === title);

  if (!movie) {
    throw new HttpError(404, `No movie was found for "${title}".`);
  }

  const ratings = movie.tsi_user_ratings ?? [];
  if (!Array.isArray(ratings)) {
    throw new Error(`The saved TSI ratings for "${title}" are invalid.`);
  }

  const previousRating = ratings.find((rating) => rating.userEmail === userEmail);
  return {
    hasRated: Boolean(previousRating),
    personalScore: previousRating ? previousRating.personalScore : null,
    communityTsiScore: movie.tsi_score ?? null,
    tsiRatingCount: movie.tsi_rating_count ?? 0,
  };
}

async function persistMovies(movies) {
  const contents = `${JSON.stringify(movies, null, 2)}\n`;
  const temporaryPath = `${moviesPath}.${process.pid}.tmp`;
  await writeFile(temporaryPath, contents, 'utf8');
  await rename(temporaryPath, moviesPath);
}

function saveMovieRating(title, userEmail, answers) {
  const update = pendingMovieUpdate.then(async () => {
    const movies = await loadMovies();
    const movie = movies.find((record) => record.title === title);

    if (!movie) {
      throw new HttpError(404, `No movie was found for "${title}".`);
    }

    const ratings = movie.tsi_user_ratings ?? [];
    if (!Array.isArray(ratings)) {
      throw new Error(`The saved TSI ratings for "${title}" are invalid.`);
    }

    const previousRating = ratings.find((rating) => rating.userEmail === userEmail);
    if (previousRating) {
      throw new HttpError(409, 'You have already rated this movie.', {
        alreadyRated: true,
        personalScore: previousRating.personalScore,
        communityTsiScore: movie.tsi_score ?? null,
        tsiRatingCount: movie.tsi_rating_count ?? 0,
      });
    }

    const questionData = await loadQuestions();
    const personalScore = calculatePersonalScore(answers, questionData);

    if (
      movie.tsi_score === null ||
      movie.tsi_score === undefined ||
      movie.tsi_rating_count === 0
    ) {
      movie.tsi_score = personalScore;
      movie.tsi_rating_count = 1;
    } else {
      if (
        !Number.isFinite(movie.tsi_score) ||
        movie.tsi_score < 0 ||
        movie.tsi_score > 100 ||
        !Number.isSafeInteger(movie.tsi_rating_count) ||
        movie.tsi_rating_count < 1
      ) {
        throw new Error(`The existing TSI score for "${title}" is invalid.`);
      }

      movie.tsi_score = (
        movie.tsi_score * movie.tsi_rating_count + personalScore
      ) / (movie.tsi_rating_count + 1);
      movie.tsi_rating_count += 1;
    }

    movie.tsi_user_ratings = [...ratings, { userEmail, personalScore }];
    await persistMovies(movies);
    return {
      personalScore,
      communityTsiScore: movie.tsi_score,
      tsiRatingCount: movie.tsi_rating_count,
    };
  });

  pendingMovieUpdate = update.catch(() => {});
  return update;
}

function persistUsers() {
  const contents = `${JSON.stringify(users, null, 2)}\n`;
  const temporaryPath = `${dataPath}.${process.pid}.tmp`;
  const save = pendingSave.then(async () => {
    await writeFile(temporaryPath, contents, 'utf8');
    await rename(temporaryPath, dataPath);
  });

  pendingSave = save.catch(() => {});
  return save;
}

function addMovieToWishlist(emailValue, title) {
  const update = pendingWishlistUpdate.then(async () => {
    const email = requireSignedInUser(emailValue);
    const user = users.find((record) => record.email === email);
    const movies = await loadMovies();

    if (!movies.some((movie) => movie.title === title)) {
      throw new HttpError(404, `No movie was found for "${title}".`);
    }

    const wishlist = user.wishlist ?? [];
    if (!Array.isArray(wishlist) || wishlist.some((entry) => typeof entry !== 'string')) {
      throw new Error('The saved wishlist is invalid.');
    }

    if (wishlist.includes(title)) {
      return { added: false, wishlist: [...wishlist] };
    }

    const previousWishlist = user.wishlist;
    user.wishlist = [...wishlist, title];
    try {
      await persistUsers();
    } catch (error) {
      user.wishlist = previousWishlist;
      throw error;
    }

    return { added: true, wishlist: [...user.wishlist] };
  });

  pendingWishlistUpdate = update.catch(() => {});
  return update;
}

function removeMovieFromWishlist(emailValue, title) {
  const update = pendingWishlistUpdate.then(async () => {
    const email = requireSignedInUser(emailValue);
    const user = users.find((record) => record.email === email);
    const wishlist = user.wishlist ?? [];

    if (!Array.isArray(wishlist) || wishlist.some((entry) => typeof entry !== 'string')) {
      throw new Error('The saved wishlist is invalid.');
    }

    if (!wishlist.includes(title)) {
      return { removed: false, wishlist: [...wishlist] };
    }

    const previousWishlist = user.wishlist;
    user.wishlist = wishlist.filter((entry) => entry !== title);
    try {
      await persistUsers();
    } catch (error) {
      user.wishlist = previousWishlist;
      throw error;
    }

    return { removed: true, wishlist: [...user.wishlist] };
  });

  pendingWishlistUpdate = update.catch(() => {});
  return update;
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let receivedBytes = 0;
    let tooLarge = false;

    request.on('data', (chunk) => {
      receivedBytes += chunk.length;

      if (receivedBytes > maxRequestBytes) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }

      if (!tooLarge) chunks.push(chunk);
    });

    request.on('end', () => {
      if (tooLarge) {
        reject(new HttpError(413, 'Request body is too large.'));
        return;
      }

      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new Error('Expected a JSON object.');
        }
        resolve(body);
      } catch {
        reject(new HttpError(400, 'Please provide valid JSON.'));
      }
    });

    request.on('error', reject);
  });
}

function normalizeEmail(value) {
  if (typeof value !== 'string') {
    throw new HttpError(400, 'Enter a valid email address.');
  }

  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }

  return email;
}

function validatePassword(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 256) {
    throw new HttpError(400, 'Enter a password of 1 to 256 characters.');
  }
  return value;
}

function publicUser(user) {
  return { name: user.name, email: user.email };
}

async function handleRequest(request, response) {
  const pathname = new URL(request.url, 'http://localhost').pathname;

  try {
    if (request.method === 'GET' && pathname === '/api/health') {
      sendJson(response, 200, { status: 'ok' });
      return;
    }

    if (request.method === 'GET' && pathname === '/api/movies') {
      const movies = await loadMovies();
      sendJson(response, 200, movies.map((movie) => {
        const publicMovie = { ...movie };
        delete publicMovie.tsi_user_ratings;
        return publicMovie;
      }));
      return;
    }

    if (request.method === 'GET' && pathname === '/api/questions') {
      sendJson(response, 200, await loadQuestions());
      return;
    }

    if (request.method === 'GET' && pathname === '/api/profile') {
      const requestUrl = new URL(request.url, 'http://localhost');
      const profile = readUserProfile(requestUrl.searchParams.get('userEmail'));
      sendJson(response, 200, profile);
      return;
    }

    if (request.method === 'POST' && pathname === '/api/profile/wishlist') {
      const body = await readJsonBody(request);
      const userEmail = requireSignedInUser(body.userEmail);
      if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
        throw new HttpError(400, 'Choose a valid movie to add to your wishlist.');
      }

      try {
        sendJson(response, 200, await addMovieToWishlist(userEmail, body.title.trim()));
      } catch (error) {
        if (error instanceof HttpError) {
          throw error;
        }

        console.error('Unable to save wishlist:', error);
        throw new HttpError(500, 'Unable to save your wishlist. No change was made.');
      }
      return;
    }

    if (request.method === 'DELETE' && pathname === '/api/profile/wishlist') {
      const body = await readJsonBody(request);
      const userEmail = requireSignedInUser(body.userEmail);
      if (typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200) {
        throw new HttpError(400, 'Choose a valid movie to remove from your wishlist.');
      }

      try {
        sendJson(response, 200, await removeMovieFromWishlist(userEmail, body.title.trim()));
      } catch (error) {
        if (error instanceof HttpError) {
          throw error;
        }

        console.error('Unable to update wishlist:', error);
        throw new HttpError(500, 'Unable to update your wishlist. No change was made.');
      }
      return;
    }

    const ratingRoute = pathname.match(/^\/api\/movies\/([^/]+)\/ratings$/);
    if (ratingRoute && request.method === 'GET') {
      let title;
      try {
        title = decodeURIComponent(ratingRoute[1]);
      } catch {
        throw new HttpError(400, 'The movie title in the request is invalid.');
      }

      const requestUrl = new URL(request.url, 'http://localhost');
      const userEmail = requireSignedInUser(requestUrl.searchParams.get('userEmail'));
      sendJson(response, 200, await getMovieRatingStatus(title, userEmail));
      return;
    }

    if (request.method === 'POST' && ratingRoute) {
      let title;
      try {
        title = decodeURIComponent(ratingRoute[1]);
      } catch {
        throw new HttpError(400, 'The movie title in the request is invalid.');
      }

      const body = await readJsonBody(request);
      if (!body.answers || typeof body.answers !== 'object' || Array.isArray(body.answers)) {
        throw new HttpError(400, 'Submit answers to all five rating questions.');
      }
      const userEmail = requireSignedInUser(body.userEmail);

      try {
        sendJson(response, 200, await saveMovieRating(title, userEmail, body.answers));
      } catch (error) {
        if (error instanceof HttpError) {
          throw error;
        }

        console.error('Unable to save movie rating:', error);
        throw new HttpError(500, 'Unable to save this rating. No community score was updated.');
      }
      return;
    }

    if (request.method !== 'POST' || !['/api/auth/signup', '/api/auth/signin'].includes(pathname)) {
      sendJson(response, 404, { error: 'Not found.' });
      return;
    }

    const body = await readJsonBody(request);
    const email = normalizeEmail(body.email);
    const password = validatePassword(body.password);

    if (pathname === '/api/auth/signup') {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name || name.length > 100) {
        throw new HttpError(400, 'Enter your name (up to 100 characters).');
      }

      if (users.some((user) => user.email === email)) {
        throw new HttpError(409, 'An account with this email already exists.');
      }

      const salt = randomBytes(16).toString('hex');
      const passwordHash = (await scrypt(password, salt, 64)).toString('hex');
      const user = { name, email, salt, passwordHash, createdAt: new Date().toISOString() };

      users.push(user);
      try {
        await persistUsers();
      } catch (error) {
        users = users.filter((record) => record !== user);
        throw error;
      }

      sendJson(response, 201, { user: publicUser(user) });
      return;
    }

    const user = users.find((record) => record.email === email);
    if (!user) {
      throw new HttpError(401, 'Email or password is incorrect.');
    }

    const candidateHash = await scrypt(password, user.salt, 64);
    const storedHash = Buffer.from(user.passwordHash, 'hex');
    if (
      storedHash.length !== candidateHash.length ||
      !timingSafeEqual(candidateHash, storedHash)
    ) {
      throw new HttpError(401, 'Email or password is incorrect.');
    }

    sendJson(response, 200, { user: publicUser(user) });
  } catch (error) {
    if (error instanceof HttpError) {
      sendJson(response, error.status, { ...error.details, error: error.message });
      return;
    }

    console.error('API request failed:', error);
    sendJson(response, 500, { error: 'Unable to process your request right now.' });
  }
}

async function start() {
  users = await loadUsers();
  const server = createServer((request, response) => {
    handleRequest(request, response);
  });

  server.listen(port, '127.0.0.1', () => {
    console.log(`Authentication API listening on http://127.0.0.1:${port}`);
  });
}

start().catch((error) => {
  console.error('Unable to start authentication API:', error);
  process.exitCode = 1;
});