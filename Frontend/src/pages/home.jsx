import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
import HeroBar from '../components/heroBar';
import { fetchHomeCatalog, selectFeaturedMovies } from '../components/homeCatalog';
import MovieCategoryRow from '../components/movieCategoryRow';
import MovieSelectionDialog from '../components/movieSelectionDialog';
import './home.css';

const categorySections = [
  {
    title: 'Movies',
    type: 'movies',
    href: '/movies',
    emptyMessage: 'No movies are available yet.',
  },
  {
    title: 'Series',
    type: 'series',
    href: '/series',
    emptyMessage: 'No series are available yet.',
  },
];

export default function Home({
  user,
  searchQuery,
  onMovieSelect,
  onMoviesClick,
  onSeriesClick,
}) {
  const [catalogs, setCatalogs] = useState({ movies: [], series: [] });
  const [loading, setLoading] = useState({ movies: true, series: true });
  const [errors, setErrors] = useState({ movies: '', series: '' });
  const [selectedMovie, setSelectedMovie] = useState(null);
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [selectionStep, setSelectionStep] = useState('watched');
  const [isSavingWishlist, setIsSavingWishlist] = useState(false);
  const [selectionMessage, setSelectionMessage] = useState('');
  const [selectionError, setSelectionError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    async function loadSection(section, loadCatalog) {
      try {
        const entries = await loadCatalog(controller.signal);
        if (!controller.signal.aborted) {
          setCatalogs((current) => ({ ...current, [section]: entries }));
        }
      } catch (fetchError) {
        if (!controller.signal.aborted) {
          setErrors((current) => ({
            ...current,
            [section]: fetchError instanceof Error
              ? fetchError.message
              : `Unable to load ${section}.`,
          }));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading((current) => ({ ...current, [section]: false }));
        }
      }
    }

    loadSection('movies', (signal) => fetchHomeCatalog('movies', signal));
    loadSection('series', (signal) => fetchHomeCatalog('series', signal));
    return () => controller.abort();
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const featuredMovies = selectFeaturedMovies(catalogs.movies);
  const allHomeEntries = [...catalogs.movies, ...catalogs.series];
  const matchingTitleCount = normalizedQuery
    ? allHomeEntries.filter((entry) => entry.title.toLowerCase().includes(normalizedQuery)).length
    : 0;
  const isLoadingCatalog = Object.values(loading).some(Boolean);
  const hasCatalogError = Object.values(errors).some(Boolean);

  const startMovieSelection = (title, media) => {
    setSelectedMovie(title);
    setSelectedMedia(media ?? null);
    setSelectionStep('watched');
    setSelectionMessage('');
    setSelectionError('');
  };

  const closeMovieSelection = () => {
    if (isSavingWishlist) return;
    setSelectedMovie(null);
    setSelectedMedia(null);
    setSelectionMessage('');
    setSelectionError('');
  };

  const handleWatched = () => {
    const title = selectedMovie;
    const media = selectedMedia;
    closeMovieSelection();
    if (title) onMovieSelect(title, media);
  };

  const addToWishlist = async () => {
    if (!selectedMovie) return;

    setIsSavingWishlist(true);
    setSelectionError('');
    try {
      const response = await apiFetch('/api/profile/wishlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userEmail: user.email,
          title: selectedMovie,
          ...(selectedMedia ?? {}),
        }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || 'Unable to update your wishlist.');
      }
      if (typeof result.added !== 'boolean') {
        throw new Error('The wishlist service returned an invalid response.');
      }

      setSelectionMessage(result.added
        ? `${selectedMovie} was added to your wishlist.`
        : `${selectedMovie} is already in your wishlist.`);
      setSelectionStep('confirmation');
    } catch (wishlistError) {
      setSelectionError(
        wishlistError instanceof Error
          ? wishlistError.message
          : 'Unable to update your wishlist.',
      );
    } finally {
      setIsSavingWishlist(false);
    }
  };

  const categoryNavigation = {
    movies: onMoviesClick,
    series: onSeriesClick,
  };

  return (
    <main className="catalog-page home-page">
      <section className="catalog-content" aria-labelledby="catalog-title">
        <div className="catalog-intro">
          <p className="catalog-eyebrow">THE SCARE INDEX</p>
          <h1 className="catalog-title" id="catalog-title">Horror movies</h1>
          <p className="catalog-description">Find your next favorite nightmare.</p>
        </div>

        {loading.movies && (
          <p className="catalog-status" role="status">Loading featured movies…</p>
        )}
        {!loading.movies && errors.movies && (
          <p className="catalog-error" role="alert">
            Featured movies are unavailable: {errors.movies}
          </p>
        )}
        {!loading.movies && !errors.movies && featuredMovies.length === 0 && (
          <p className="catalog-status">No movies with enough TMDB votes to feature yet.</p>
        )}
        {!loading.movies && !errors.movies && featuredMovies.length > 0 && (
          <HeroBar
            slides={featuredMovies}
            onSelectMovie={startMovieSelection}
            paused={Boolean(selectedMovie)}
          />
        )}
        {!isLoadingCatalog && !hasCatalogError && normalizedQuery && matchingTitleCount === 0 && (
          <p className="catalog-search-status" role="status">
            No titles match “{searchQuery}”. The cards are blurred.
          </p>
        )}
        {!isLoadingCatalog && !hasCatalogError && normalizedQuery && matchingTitleCount > 0 && (
          <p className="catalog-search-status" role="status">
            {matchingTitleCount} {matchingTitleCount === 1 ? 'title' : 'titles'} found.
          </p>
        )}

        <div className="home-categories">
          {categorySections.map((category) => (
            <MovieCategoryRow
              key={category.type}
              {...category}
              movies={catalogs[category.type]}
              searchQuery={normalizedQuery}
              isLoading={loading[category.type]}
              error={errors[category.type]}
              onViewAll={categoryNavigation[category.type]}
              onMovieSelect={startMovieSelection}
            />
          ))}
        </div>
      </section>

      <MovieSelectionDialog
        selectedMovie={selectedMovie}
        mediaLabel={selectedMedia?.mediaType === 'series' ? 'series' : 'movie'}
        selectionStep={selectionStep}
        isSavingWishlist={isSavingWishlist}
        selectionMessage={selectionMessage}
        selectionError={selectionError}
        onClose={closeMovieSelection}
        onWatched={handleWatched}
        onChooseWishlist={() => setSelectionStep('wishlist')}
        onAddToWishlist={addToWishlist}
      />
    </main>
  );
}