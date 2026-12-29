import { useEffect, useState } from 'react';

export default function HeroBar({ slides = [], onSelectMovie, paused = false }) {
  const featuredSlides = slides.slice(0, 6);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleMotionPreferenceChange = (event) => {
      setPrefersReducedMotion(event.matches);
    };

    mediaQuery.addEventListener('change', handleMotionPreferenceChange);
    return () => mediaQuery.removeEventListener('change', handleMotionPreferenceChange);
  }, []);

  useEffect(() => {
    if (featuredSlides.length < 2 || isHovered || paused || prefersReducedMotion) {
      return undefined;
    }

    const timerId = window.setInterval(() => {
      setActiveIndex((currentIndex) => (currentIndex + 1) % featuredSlides.length);
    }, 3000);

    return () => window.clearInterval(timerId);
  }, [activeIndex, featuredSlides.length, isHovered, paused, prefersReducedMotion]);

  const featuredMovie = featuredSlides[activeIndex] || featuredSlides[0];
  if (!featuredMovie) return null;

  const showPreviousSlide = () => {
    setActiveIndex((currentIndex) => (
      (currentIndex - 1 + featuredSlides.length) % featuredSlides.length
    ));
  };
  const showNextSlide = () => {
    setActiveIndex((currentIndex) => (currentIndex + 1) % featuredSlides.length);
  };

  return (
    <section
      className="featured-carousel"
      aria-label="Featured titles"
      aria-roledescription="carousel"
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
    >
      <div
        className="featured-carousel__background"
        key={featuredMovie.tmdb_id ?? featuredMovie.title}
        style={{
          backgroundImage: `linear-gradient(90deg, rgb(16 17 21 / 96%) 0%, rgb(16 17 21 / 78%) 44%, rgb(16 17 21 / 18%) 100%), url("${featuredMovie.backdrop_url || featuredMovie.picture.url}")`,
        }}
        aria-hidden="true"
      />
      <div className="featured-carousel__content">
        <p className="featured-carousel__eyebrow">FEATURED</p>
        <h2 className="featured-carousel__title">{featuredMovie.title}</h2>
        <p className="featured-carousel__description">
          Discover your next unsettling watch.
        </p>
        <button
          className="featured-carousel__action"
          type="button"
          onClick={() => onSelectMovie(featuredMovie.title, {
            tmdbId: featuredMovie.tmdb_id,
            mediaType: featuredMovie.media_type,
            posterUrl: featuredMovie.picture.url,
          })}
        >
          Explore title
        </button>
      </div>

      {featuredSlides.length > 1 && (
        <>
          <button
            className="featured-carousel__control featured-carousel__control--previous"
            type="button"
            aria-label="Previous featured title"
            onClick={showPreviousSlide}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <button
            className="featured-carousel__control featured-carousel__control--next"
            type="button"
            aria-label="Next featured title"
            onClick={showNextSlide}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
          <div className="featured-carousel__indicators" aria-label="Choose featured title">
            {featuredSlides.map((movie, index) => (
              <button
                className={`featured-carousel__indicator${index === activeIndex ? ' featured-carousel__indicator--active' : ''}`}
                key={movie.title}
                type="button"
                aria-label={`Show slide ${index + 1}: ${movie.title}`}
                aria-pressed={index === activeIndex}
                onClick={() => setActiveIndex(index)}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
