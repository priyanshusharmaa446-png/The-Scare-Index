# The Scare Index

The Scare Index (TSI) is a horror-focused movie and series discovery site. Instead of relying only on a conventional star rating, it uses a short questionnaire to estimate how scary a title is for each viewer.

## How the Scare Index works

After watching a title, a signed-in user answers five questions with **Yes**, **Kinda**, or **No**. Each answer is converted to a value using the rating scale in `Backend/Data/questions.json`, multiplied by that question's weight, and added to produce the user's personal TSI percentage (0–100%).

The site displays a community TSI score alongside the number of submitted ratings. The first rating becomes the initial community score; each later rating updates it as a weighted average of the previous community score and the new personal score. Each account can rate a title once.

## Features

- Browse horror movies and series, with a featured carousel and category pages.
- Search the catalog and view poster cards with community TSI information.
- Sign up and sign in to submit ratings and manage a personal wishlist.
- Add titles to a wishlist and mark them as watched.
- View a title's existing community score and your previous personal score if you've already rated it.

## Technology

- **Frontend:** React, Vite, and JavaScript/JSX (with a TypeScript profile page).
- **Backend:** Node.js and Express.
- **Storage:** JSON files in `Backend/Data/`.

## Run locally

Prerequisite: install a current Node.js release that supports Vite 8.

Install and start the backend:

```sh
cd Backend
npm ci
npm start
```

In a second terminal, install and start the frontend:

```sh
cd Frontend
npm ci
npm run dev
```

Open the local URL printed by Vite. During development, Vite proxies `/api` requests to the backend on port `3002`.

## Test the TMDB movie endpoint

Copy `Backend/.env.example` to `Backend/.env` and replace the placeholders with your TMDB API Read Access Token and a random `SESSION_SECRET` of at least 32 characters. Keep `.env` private; it is ignored by Git. The backend uses the session secret to sign a 30-day HTTP-only login cookie. For a deployed frontend hosted on a separate origin, set `FRONTEND_ORIGINS` to its exact origin (or comma-separated allowed origins). Restart the backend after changing these settings.

With the backend running, the paginated catalog endpoints are:

```text
http://127.0.0.1:3002/api/tmdb/movies?page=1
http://127.0.0.1:3002/api/tmdb/series?page=1
```

Both endpoints accept a `page` query parameter and return pagination metadata with each page of results. The original `GET /api/tmdb/movies` URL without a page parameter remains available and returns its first-page movie array. Movies are discovered using the Horror genre, and series use TMDB's Horror keyword. Results include poster URLs and local TSI scores when available; results without posters are omitted. TMDB vote averages are not used as TSI scores.

The Movies and Series pages display TMDB discovery results only. Matching local titles contribute their saved TSI scores and rating counts, but local catalog entries are not added to those pages.

Useful frontend commands:

```sh
npm run build
npm run lint
```

## Data files

- `Backend/Data/movies.json` contains the catalog, poster URLs, and community TSI scores and rating counts.
- `Backend/Data/questions.json` contains the prompts, answer scale, and weights used to calculate personal TSI.
- `Backend/Data/loginfo.json` stores account records and wishlists. It is local runtime data and should not be committed.
- `Backend/Data/tmdb_tsi_ratings.json` stores TSI ratings for TMDB titles that are not already in the local catalog. It is generated at runtime and should not be committed.

The backend updates movie scores and account data through its API; the browser does not write directly to these files. Passwords are stored as salted scrypt hashes.

## Notes

This project uses npm, not Python. Frontend and backend dependencies and their exact lockfile versions are recorded in `Frontend/package-lock.json` and `Backend/package-lock.json`. See `.gitignore` for files that should stay out of version control.
