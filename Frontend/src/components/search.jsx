import { useId, useState } from 'react';
import './search.css';

export default function Search({ onSearch, placeholder = 'Search movies...' }) {
  const inputId = useId();
  const [query, setQuery] = useState('');

  const submitSearch = (event) => {
    event.preventDefault();
    onSearch(query.trim());
  };

  const clearSearch = () => {
    setQuery('');
    onSearch('');
  };

  return (
    <form className="movie-search" role="search" onSubmit={submitSearch}>
      <label className="movie-search__label" htmlFor={inputId}>
        Search movies
      </label>

      <svg
        className="movie-search__icon"
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="10.8" cy="10.8" r="6.8" />
        <path d="m16 16 4.2 4.2" />
      </svg>

      <input
        className="movie-search__input"
        id={inputId}
        type="search"
        placeholder={placeholder}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />

      {query && (
        <button
          className="movie-search__clear"
          type="button"
          onClick={clearSearch}
          aria-label="Clear search"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="m5 5 10 10M15 5 5 15" />
          </svg>
        </button>
      )}

      <button className="movie-search__submit" type="submit">
        Search
      </button>
    </form>
  );
}