# The Scare Index

The Scare Index (TSI) is a horror-focused movie and series discovery site. Instead of relying only on a conventional star rating, it uses a short questionnaire to estimate how scary a title is for each viewer.

## How the Scare Index works

After watching a title, a signed-in user answers five questions with **Yes**, **Kinda**, or **No**. Each answer is converted to a value using the rating scale in `Backend/Data/questions.json`, multiplied by that question's weight, and added to produce the user's personal TSI percentage (0–100%).

The site displays a community TSI score alongside the number of submitted ratings. The first rating becomes the initial community score; each later rating updates it as a weighted average of the previous community score and the new personal score. Each account can rate a title once.

## Features

- Browse horror movies, series, and anime, with a featured carousel and category pages.
- Search the catalog and view poster cards with community TSI information.
- Sign up and sign in to submit ratings and manage a personal wishlist.
- Add titles to a wishlist and mark them as watched.
- View a title's existing community score and your previous personal score if you've already rated it.

## Technology

- **Frontend:** React, Vite, and JavaScript/JSX (with a TypeScript profile page).
- **Backend:** Node.js HTTP server using built-in APIs.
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

Useful frontend commands:

```sh
npm run build
npm run lint
```

## Data files

- `Backend/Data/movies.json` contains the catalog, poster URLs, and community TSI scores and rating counts.
- `Backend/Data/questions.json` contains the prompts, answer scale, and weights used to calculate personal TSI.
- `Backend/Data/loginfo.json` stores account records and wishlists. It is local runtime data and should not be committed.

The backend updates movie scores and account data through its API; the browser does not write directly to these files. Passwords are stored as salted scrypt hashes.

## Notes

This project uses npm, not Python. Frontend and backend dependencies and their exact lockfile versions are recorded in `Frontend/package-lock.json` and `Backend/package-lock.json`. See `.gitignore` for files that should stay out of version control.
