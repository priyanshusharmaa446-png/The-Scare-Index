import Search from './search';
import './navbar.css';

export default function Navbar({
  user,
  onSignOut,
  onSearch,
  onHomeClick,
  onProfileClick,
  onMoviesClick,
  onSeriesClick,
  onAnimeClick,
  isHome,
  isProfile,
  isMovies,
  isSeries,
  isAnime,
}) {
  const handleNavigationClick = (event, navigate) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }

    event.preventDefault();
    navigate();
  };

  return (
    <header className="site-navbar">
      <div className="site-navbar__inner">
        <div className="site-navbar__identity">
          <a
            className="site-navbar__brand auth-brand"
            href="/"
            aria-label="The Scare Index home"
            onClick={(event) => handleNavigationClick(event, onHomeClick)}
          >
            <span className="auth-brand-mark" aria-hidden="true">S</span>
            <span>The Scare Index</span>
          </a>

          <div className="site-navbar__account">
            <span className="site-navbar__account-name">{user.name || user.email}</span>
            <button className="site-navbar__signout" type="button" onClick={onSignOut}>
              Sign out
            </button>
          </div>
        </div>

        <nav className="site-navbar__navigation" aria-label="Main navigation">
          <ul className="site-navbar__links">
            <li>
              <a
                className={`site-navbar__label${isProfile ? ' site-navbar__label--active' : ''}`}
                href="/profile"
                aria-current={isProfile ? 'page' : undefined}
                onClick={(event) => handleNavigationClick(event, onProfileClick)}
              >
                Profile
              </a>
            </li>
            <li>
              <a
                className={`site-navbar__label${isHome ? ' site-navbar__label--active' : ''}`}
                href="/"
                aria-current={isHome ? 'page' : undefined}
                onClick={(event) => handleNavigationClick(event, onHomeClick)}
              >
                Home
              </a>
            </li>
            <li>
              <a
                className={`site-navbar__label${isMovies ? ' site-navbar__label--active' : ''}`}
                href="/movies"
                aria-current={isMovies ? 'page' : undefined}
                onClick={(event) => handleNavigationClick(event, onMoviesClick)}
              >
                Movies
              </a>
            </li>
            <li>
              <a
                className={`site-navbar__label${isSeries ? ' site-navbar__label--active' : ''}`}
                href="/series"
                aria-current={isSeries ? 'page' : undefined}
                onClick={(event) => handleNavigationClick(event, onSeriesClick)}
              >
                Series
              </a>
            </li>
            <li>
              <a
                className={`site-navbar__label${isAnime ? ' site-navbar__label--active' : ''}`}
                href="/anime"
                aria-current={isAnime ? 'page' : undefined}
                onClick={(event) => handleNavigationClick(event, onAnimeClick)}
              >
                Anime
              </a>
            </li>
          </ul>
        </nav>

        <div className="site-navbar__search">
          <Search onSearch={onSearch} />
        </div>
      </div>
    </header>
  );
}
