import HttpError from '../lib/httpError.js';
import {
  loadMovies,
  loadQuestions,
  loadTmdbRatings,
  persistMovies,
  persistTmdbRatings,
} from './dataStore.js';
import { requireSignedInUser } from './authService.js';

let pendingMovieUpdate = Promise.resolve();

export function parseTmdbIdentity(tmdbIdValue, mediaTypeValue) {
  if (tmdbIdValue === null || tmdbIdValue === undefined) {
    if (mediaTypeValue === null || mediaTypeValue === undefined) return null;
    throw new HttpError(400, 'A TMDB ID is required for this title.');
  }

  const tmdbId = Number(tmdbIdValue);
  if (
    !Number.isSafeInteger(tmdbId) ||
    tmdbId < 1 ||
    !['movies', 'series'].includes(mediaTypeValue)
  ) {
    throw new HttpError(400, 'The TMDB title information is invalid.');
  }

  return { tmdbId, mediaType: mediaTypeValue };
}

function findTmdbRating(records, identity) {
  return records.find((record) => (
    record.tmdbId === identity.tmdbId &&
    record.mediaType === identity.mediaType
  ));
}

function findLocalMovie(movies, title, identity) {
  const matchingTitles = movies.filter((movie) => movie.title === title);
  if (identity) {
    return matchingTitles.find((movie) => movie.type === identity.mediaType);
  }

  return matchingTitles[0];
}

function ratingStatusForMovie(movie, userEmail) {
  const ratings = movie.tsi_user_ratings ?? [];
  if (!Array.isArray(ratings)) {
    throw new Error(`The saved TSI ratings for "${movie.title}" are invalid.`);
  }

  const previousRating = ratings.find((rating) => rating.userEmail === userEmail);
  return {
    hasRated: Boolean(previousRating),
    personalScore: previousRating ? previousRating.personalScore : null,
    communityTsiScore: movie.tsi_score ?? null,
    tsiRatingCount: movie.tsi_rating_count ?? 0,
  };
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

  const personalScore = questions.reduce(
    (total, question) => total + ratingScale[answers[question.id]] * question.weight,
    0,
  );

  if (!Number.isFinite(personalScore) || personalScore < 0 || personalScore > 100) {
    throw new Error('The calculated personal TSI score is outside the valid range.');
  }

  return personalScore;
}

export async function getMovieRatingStatus(title, emailValue, identity) {
  const userEmail = requireSignedInUser(emailValue);
  const movies = await loadMovies();
  const movie = findLocalMovie(movies, title, identity);
  if (movie) return ratingStatusForMovie(movie, userEmail);

  if (!identity) {
    throw new HttpError(404, `No movie was found for "${title}".`);
  }

  const tmdbRatings = await loadTmdbRatings();
  const tmdbMovie = findTmdbRating(tmdbRatings, identity);
  if (!tmdbMovie) {
    return {
      hasRated: false,
      personalScore: null,
      communityTsiScore: null,
      tsiRatingCount: 0,
    };
  }

  return ratingStatusForMovie(tmdbMovie, userEmail);
}

export function saveMovieRating(title, emailValue, answers, identity) {
  const update = pendingMovieUpdate.then(async () => {
    const userEmail = requireSignedInUser(emailValue);
    const movies = await loadMovies();
    const movie = findLocalMovie(movies, title, identity);

    if (!movie) {
      if (!identity) {
        throw new HttpError(404, `No movie was found for "${title}".`);
      }

      const tmdbRatings = await loadTmdbRatings();
      let tmdbMovie = findTmdbRating(tmdbRatings, identity);
      const tmdbUserRatings = tmdbMovie?.tsi_user_ratings ?? [];
      if (!Array.isArray(tmdbUserRatings)) {
        throw new Error(`The saved TSI ratings for "${title}" are invalid.`);
      }

      const previousTmdbRating = tmdbUserRatings.find((rating) => rating.userEmail === userEmail);
      if (previousTmdbRating) {
        throw new HttpError(409, 'You have already rated this title.', {
          alreadyRated: true,
          personalScore: previousTmdbRating.personalScore,
          communityTsiScore: tmdbMovie.tsi_score,
          tsiRatingCount: tmdbMovie.tsi_rating_count,
        });
      }

      const questionData = await loadQuestions();
      const personalScore = calculatePersonalScore(answers, questionData);
      if (!tmdbMovie) {
        tmdbMovie = {
          ...identity,
          title,
          tsi_score: personalScore,
          tsi_rating_count: 1,
          tsi_user_ratings: [{ userEmail, personalScore }],
        };
        tmdbRatings.push(tmdbMovie);
      } else {
        if (
          !Number.isFinite(tmdbMovie.tsi_score) ||
          tmdbMovie.tsi_score < 0 ||
          tmdbMovie.tsi_score > 100 ||
          !Number.isSafeInteger(tmdbMovie.tsi_rating_count) ||
          tmdbMovie.tsi_rating_count < 1
        ) {
          throw new Error(`The existing TSI score for "${title}" is invalid.`);
        }

        tmdbMovie.tsi_score = (
          tmdbMovie.tsi_score * tmdbMovie.tsi_rating_count + personalScore
        ) / (tmdbMovie.tsi_rating_count + 1);
        tmdbMovie.tsi_rating_count += 1;
        tmdbMovie.tsi_user_ratings = [...tmdbUserRatings, { userEmail, personalScore }];
      }

      await persistTmdbRatings(tmdbRatings);
      return {
        personalScore,
        communityTsiScore: tmdbMovie.tsi_score,
        tsiRatingCount: tmdbMovie.tsi_rating_count,
      };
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
