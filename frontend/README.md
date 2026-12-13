# Notes App: frontend

React (Vite) frontend of the Notes App. See the [root README](../README.md) for the full project,
the API reference and the backend setup.

```cmd
cd frontend
npm install
npm run dev
```

- `npm run dev`: development server on http://localhost:5173 (`/api` is proxied to the backend on port 5000)
- `npm run build`: production build in `dist/`
- `npm run lint`: ESLint
- `npm test`: Jest + React Testing Library
- `npm run test:coverage`: tests with coverage (`coverage/lcov.info`)
