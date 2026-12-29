import { useEffect, useId, useState } from 'react';
import { apiFetch } from '../api.js';
import './movie.css';

const answerOptions = ['yes', 'kinda', 'no'];

function isValidQuestionData(data) {
  if (
    !data ||
    !data.ratingScale ||
    !Array.isArray(data.questions) ||
    data.questions.length !== 5
  ) {
    return false;
  }

  const hasValidScale = answerOptions.every((answer) => (
    Number.isFinite(data.ratingScale[answer]) &&
    data.ratingScale[answer] >= 0 &&
    data.ratingScale[answer] <= 1
  ));
  const hasValidQuestions = data.questions.every((question) => (
    question &&
    typeof question.id === 'string' &&
    typeof question.label === 'string' &&
    typeof question.prompt === 'string' &&
    Number.isFinite(question.weight) &&
    question.weight >= 0 &&
    question.required === true
  ));
  if (!hasValidScale || !hasValidQuestions) {
    return false;
  }

  const totalWeight = data.questions.reduce((total, question) => total + question.weight, 0);

  return Math.abs(totalWeight - 100) < 0.001;
}

export default function Movie({ title, user, tmdbId, mediaType, posterUrl }) {
  const formId = useId();
  const requestedTitle = typeof title === 'string' ? title.trim() : '';
  const userEmail = typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '';
  const reviewKey = `${requestedTitle}\u0000${userEmail}\u0000${tmdbId ?? ''}\u0000${mediaType ?? ''}`;
  const [movie, setMovie] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [existingRating, setExistingRating] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadedReviewKey, setLoadedReviewKey] = useState('');
  const [isRequestLoading, setIsRequestLoading] = useState(true);
  const [error, setError] = useState('');
  const [validationMessage, setValidationMessage] = useState('');
  const [submissionError, setSubmissionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    if (!requestedTitle || !userEmail) {
      return () => controller.abort();
    }

    async function loadReviewData() {
      try {
        const ratingStatusUrl = new URL(
          `/api/movies/${encodeURIComponent(requestedTitle)}/ratings`,
          window.location.origin,
        );
        ratingStatusUrl.searchParams.set('userEmail', userEmail);
        if (Number.isSafeInteger(tmdbId) && ['movies', 'series'].includes(mediaType)) {
          ratingStatusUrl.searchParams.set('tmdbId', String(tmdbId));
          ratingStatusUrl.searchParams.set('mediaType', mediaType);
        }

        const [moviesResponse, ratingResponse] = await Promise.all([
          apiFetch('/api/movies', { signal: controller.signal }),
          apiFetch(ratingStatusUrl, { signal: controller.signal }),
        ]);

        const [movies, ratingStatus] = await Promise.all([
          moviesResponse.json(),
          ratingResponse.json(),
        ]);

        if (!moviesResponse.ok) {
          throw new Error(movies.error || 'Movie data is unavailable right now.');
        }
        if (!ratingResponse.ok) {
          throw new Error(ratingStatus.error || 'Unable to check your previous rating.');
        }
        if (!Array.isArray(movies)) {
          throw new Error('Movie data is missing or invalid.');
        }
        if (!ratingStatus || typeof ratingStatus.hasRated !== 'boolean') {
          throw new Error('The rating status response is invalid.');
        }
        if (
          ratingStatus.hasRated &&
          (
            !Number.isFinite(ratingStatus.personalScore) ||
            ratingStatus.personalScore < 0 ||
            ratingStatus.personalScore > 100 ||
            !Number.isFinite(ratingStatus.communityTsiScore) ||
            ratingStatus.communityTsiScore < 0 ||
            ratingStatus.communityTsiScore > 100 ||
            !Number.isSafeInteger(ratingStatus.tsiRatingCount) ||
            ratingStatus.tsiRatingCount < 1
          )
        ) {
          throw new Error('The saved rating data is invalid.');
        }

        const localMovie = movies.find((item) => (
          item &&
          typeof item.title === 'string' &&
          item.title.trim().toLowerCase() === requestedTitle.toLowerCase()
        ));
        const matchingMovie = localMovie || (
          Number.isSafeInteger(tmdbId) &&
          ['movies', 'series'].includes(mediaType)
            ? {
              title: requestedTitle,
              type: mediaType,
              picture: { url: posterUrl },
            }
            : null
        );

        if (!matchingMovie) {
          throw new Error(`No movie was found for "${requestedTitle}".`);
        }

        let questionData = null;
        if (!ratingStatus.hasRated) {
          const questionsResponse = await apiFetch('/api/questions', {
            signal: controller.signal,
          });
          questionData = await questionsResponse.json();
          if (!questionsResponse.ok) {
            throw new Error(questionData.error || 'Rating questions are unavailable right now.');
          }
          if (!isValidQuestionData(questionData)) {
            throw new Error('The five required rating questions or their rating scale are missing or invalid.');
          }
        }

        setMovie(matchingMovie);
        setQuestions(questionData ? questionData.questions : []);
        setAnswers({});
        setExistingRating(ratingStatus);
        setValidationMessage('');
        setSubmissionError('');
        setError('');
        setLoadedReviewKey(reviewKey);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError instanceof Error
            ? loadError.message
            : 'Unable to load movie review data.');
          setAnswers({});
          setExistingRating(null);
          setValidationMessage('');
          setSubmissionError('');
          setLoadedReviewKey(reviewKey);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsRequestLoading(false);
        }
      }
    }

    loadReviewData();
    return () => controller.abort();
  }, [requestedTitle, userEmail, tmdbId, mediaType, posterUrl, reviewKey]);

  const handleAnswerChange = (questionId, answer) => {
    setAnswers((currentAnswers) => ({ ...currentAnswers, [questionId]: answer }));
    setValidationMessage('');
    setSubmissionError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const unansweredQuestions = questions.filter((question) => !answers[question.id]);

    if (unansweredQuestions.length > 0) {
      setValidationMessage(
        `Please answer all five questions. ${unansweredQuestions.length} still unanswered.`,
      );
      return;
    }

    setValidationMessage('');
    setSubmissionError('');
    setIsSubmitting(true);

    try {
      const response = await apiFetch(
        `/api/movies/${encodeURIComponent(movie.title)}/ratings`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            answers,
            userEmail,
            ...(Number.isSafeInteger(tmdbId) && ['movies', 'series'].includes(mediaType)
              ? { tmdbId, mediaType }
              : {}),
          }),
        },
      );
      const result = await response.json();

      if (response.status === 409 && result?.alreadyRated === true) {
        if (
          !Number.isFinite(result.personalScore) ||
          result.personalScore < 0 ||
          result.personalScore > 100 ||
          !Number.isFinite(result.communityTsiScore) ||
          result.communityTsiScore < 0 ||
          result.communityTsiScore > 100 ||
          !Number.isSafeInteger(result.tsiRatingCount) ||
          result.tsiRatingCount < 1
        ) {
          throw new Error('The server returned invalid data for the saved rating.');
        }

        setExistingRating({
          hasRated: true,
          personalScore: result.personalScore,
          communityTsiScore: result.communityTsiScore,
          tsiRatingCount: result.tsiRatingCount,
        });
        setSubmissionError('');
        return;
      }

      if (!response.ok) {
        throw new Error(result.error || 'Unable to save this rating.');
      }
      if (
        !result ||
        typeof result !== 'object' ||
        !Number.isFinite(result.personalScore) ||
        result.personalScore < 0 ||
        result.personalScore > 100 ||
        !Number.isFinite(result.communityTsiScore) ||
        result.communityTsiScore < 0 ||
        result.communityTsiScore > 100 ||
        !Number.isSafeInteger(result.tsiRatingCount) ||
        result.tsiRatingCount < 1
      ) {
        throw new Error('The server returned an invalid rating result.');
      }

      setExistingRating({
        hasRated: true,
        personalScore: result.personalScore,
        communityTsiScore: result.communityTsiScore,
        tsiRatingCount: result.tsiRatingCount,
      });
    } catch (submitError) {
      setSubmissionError(
        submitError instanceof Error ? submitError.message : 'Unable to save this rating.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!requestedTitle) {
    return <main className="movie-review-page"><p className="movie-review-error" role="alert">A movie title was not provided.</p></main>;
  }

  if (!userEmail) {
    return <main className="movie-review-page"><p className="movie-review-error" role="alert">Sign in to submit or view a movie rating.</p></main>;
  }

  const isLoading = isRequestLoading || loadedReviewKey !== reviewKey;
  const currentError = loadedReviewKey === reviewKey ? error : '';

  if (isLoading) {
    return <main className="movie-review-page"><p role="status">Loading movie review...</p></main>;
  }

  if (currentError) {
    return <main className="movie-review-page"><p className="movie-review-error" role="alert">{currentError}</p></main>;
  }

  const movieHeader = (
    <header className="movie-review__header">
      {movie.picture?.url ? (
        <img className="movie-review__poster" src={movie.picture.url} alt={`${movie.title} poster`} />
      ) : (
        <div className="movie-review__poster-fallback" role="img" aria-label={`Poster unavailable for ${movie.title}`}>
          Poster unavailable
        </div>
      )}
      <div>
        <p className="movie-review__eyebrow">YOUR PERSONAL REVIEW</p>
        <h1 className="movie-review__title">{movie.title}</h1>
        <p className="movie-review__intro">
          {existingRating?.hasRated
            ? 'View your submitted rating and the community score.'
            : 'Answer these five questions to calculate your personal TSI score.'}
        </p>
      </div>
    </header>
  );

  if (existingRating?.hasRated) {
    return (
      <main className="movie-review-page">
        <article className="movie-review">
          {movieHeader}
          <section className="movie-review__already-rated" role="status">
            <p>You have already rated this movie.</p>
            <div className="movie-review__scores">
              <div className="movie-review__score">
                <span>Your personal TSI score</span>
                <strong>{existingRating.personalScore.toFixed(1)}%</strong>
              </div>
              <div className="movie-review__score">
                <span>Community TSI ({existingRating.tsiRatingCount} {existingRating.tsiRatingCount === 1 ? 'rating' : 'ratings'})</span>
                <strong>{existingRating.communityTsiScore.toFixed(1)}%</strong>
              </div>
            </div>
          </section>
        </article>
      </main>
    );
  }

  return (
    <main className="movie-review-page">
      <article className="movie-review">
        {movieHeader}

        <form className="movie-review__form" onSubmit={handleSubmit}>
          {questions.map((question, questionIndex) => (
            <fieldset className="movie-review__question" key={question.id} disabled={isSubmitting}>
              <legend>
                <span className="movie-review__question-number">
                  {String(questionIndex + 1).padStart(2, '0')}
                </span>
                <span className="movie-review__question-text">
                  <span className="movie-review__label">{question.label}</span>
                  <span>{question.prompt}</span>
                </span>
              </legend>

              <div className="movie-review__answers">
                {answerOptions.map((answer) => {
                  const optionId = `${formId}-${question.id}-${answer}`;
                  return (
                    <label className="movie-review__answer" htmlFor={optionId} key={answer}>
                      <input
                        id={optionId}
                        type="radio"
                        name={`${formId}-${question.id}`}
                        value={answer}
                        checked={answers[question.id] === answer}
                        onChange={() => handleAnswerChange(question.id, answer)}
                      />
                      <span>{answer[0].toUpperCase() + answer.slice(1)}</span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}

          {(validationMessage || submissionError) && (
            <p className="movie-review__validation" role="alert">
              {validationMessage || submissionError}
            </p>
          )}

          <button className="movie-review__submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving review...' : 'Submit review'}
          </button>

        </form>
      </article>
    </main>
  );
}