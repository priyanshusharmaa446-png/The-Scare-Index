# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.

## Run the application locally

Start the authentication API from the project root in one terminal:

```sh
cd Backend
npm start
```

Then start the frontend from the project root in a second terminal:

```sh
cd Frontend
npm run dev
```

The Vite development server proxies `/api` requests to the backend on port 3002. Accounts are stored in `Backend/Data/loginfo.json`; passwords are saved as salted scrypt hashes, not plaintext.

The signed-in home page loads the movie catalog from `GET /api/movies`, which reads `Backend/Data/movies.json`.

Movie reviews load prompts from `GET /api/questions` and submit completed answers to `POST /api/movies/:title/ratings`. The backend calculates the personal TSI score and updates the movie's community score and rating count in `Backend/Data/movies.json`.
