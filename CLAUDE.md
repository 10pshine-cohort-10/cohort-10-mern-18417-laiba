# CLAUDE.md

Context and rules for working on this repo. Follow them in every step.

## Project

A full-stack **Notes App** (MERN-style, but with MySQL instead of MongoDB), built as an internship assignment.

- Users can sign up, log in and log out.
- Logged-in users can create, edit and delete **their own** notes, using a rich text editor.

Repo layout:

- `backend/`: Node.js + Express API (exists)
- `frontend/`: React app created with Vite (JavaScript, ESLint)
- root: `package.json` (tooling only), `scripts/` (Sonar helpers), `sonar-project.properties`

Environment: Windows, **cmd** in the VS Code terminal. Give commands in cmd syntax
(for example `copy`, not `cp`, and `set VAR=value`, not `export`).

## Required tech (from the assignment)

### Backend

- Node.js + **Express 5** (async errors in route handlers are passed to the error middleware automatically)
- **MySQL** through `mysql2/promise`. **No ORM.**
- **JWT** auth (`jsonwebtoken`), passwords hashed with **bcryptjs**
- Logging with **Pino + pino-http** (`pino-pretty` for local dev only)
- Tests with **Mocha + Chai v4 + Sinon + Supertest**

### Frontend

- React (Vite) + React Router
- A rich text editor
- Tests with **Jest + React Testing Library**

### Quality and workflow

- **SonarQube** for code quality (a later step)
- Git with **feature branches** and **Pull Requests** into `main`
- **CodeRabbit** reviews every PR. All **HIGH** and **CRITICAL** issues must be fixed before merge.

## Backend conventions

### Module system

- **CommonJS only** (`require` / `module.exports`). `backend/package.json` has `"type": "commonjs"`.
- **Chai must stay on v4.** Chai v5+ is ESM-only and will not work with `require`. Never upgrade it.

### Folder structure (`backend/src`)

```
backend/
  src/
    config/        # env loading (dotenv), DB pool, logger setup
    routes/        # Express routers: URL + middleware -> controller
    controllers/   # req/res only: read input, call service, send response
    services/      # business logic (hashing, JWT, rules, ownership checks)
    repositories/  # ALL SQL lives here, nothing else touches the DB
    middlewares/   # auth (JWT check), validation, global error handler
    utils/         # small helpers (e.g. custom AppError class)
    app.js         # builds and exports the Express app (used by tests)
    server.js      # imports app.js and calls listen()
  database/
    schema.sql     # database notes_app, tables users + notes
  test/            # Mocha tests (controllers, services, repositories)
  .env             # real secrets, git-ignored, never committed
  .env.example     # same keys, placeholder values only
```

### Layer rules

- **Controllers** handle `req` / `res` only. No SQL, no business logic.
- **Services** hold the business logic. They call repositories and do not touch `req` / `res`.
- **Repositories** hold all SQL.
- **Parameterized queries only** (`?` placeholders with `pool.execute(sql, params)`). Never build SQL by joining strings or using template literals with user input.
- **Every notes query must be scoped to the logged-in user's id**, for example
  `WHERE id = ? AND user_id = ?`. A user must never be able to read, edit or delete another user's note.
- `app.js` must not call `listen()`, so Supertest can import the app without starting a server.

### Config and secrets

- All config comes from environment variables, loaded with **dotenv**.
- Secrets live in `backend/.env` (git-ignored).
- `backend/.env.example` holds the same keys with **placeholder values only**. Keep it in sync when adding a new variable.
- Never hard-code secrets (DB password, JWT secret) in code.

### Database

- Schema file: `backend/database/schema.sql`
- Database name: `notes_app`
- Tables: `users`, `notes` (`notes.user_id` references `users.id`)

### Logging (Pino + pino-http)

- Log every HTTP request/response with pino-http.
- Log errors (in the global error handler).
- Log important user activity: **signup, login, note create, note update, note delete** (with user id / note id).
- **Never log passwords, password hashes, JWTs or the `Authorization` header.** Use Pino `redact` for these paths.

### Error handling

- One **global error-handling middleware**, registered last in `app.js`.
- It logs the error with Pino and returns clean JSON, for example `{ "error": { "message": "Note not found" } }`, with the right status code.
- Never send stack traces or raw SQL errors to the client. Unknown errors become a generic 500 message.

### Tests

- Mocha + Chai v4 (`expect`) + Sinon (stubs/spies) + Supertest (HTTP).
- Test all three layers: **controllers, services, repositories**.
- Unit tests stub the layer below with Sinon (services stub repositories, repositories stub the DB pool), so they run without a real database.
- Restore Sinon stubs after each test (`sinon.restore()` in `afterEach`).

## Frontend conventions

### Basics

- React 19 + Vite, **JavaScript (no TypeScript)**, ES modules (`frontend/package.json` has `"type": "module"`).
  Config files that must be CommonJS use `.cjs` (`babel.config.cjs`, `jest.config.cjs`).
- Function components and hooks only.
- Routing with `react-router-dom` (v7). `main.jsx` sets up `BrowserRouter` → `AuthProvider` → `App`.
  `App.jsx` only declares the routes, so tests can wrap it in a `MemoryRouter`.
- Styling: **plain CSS only**, one global stylesheet `src/index.css`.
  - Design tokens are CSS variables in `:root`; use them, don't hard-code colours.
  - Simple BEM-like class names (`navbar__links`, `btn btn--primary`).
  - Responsive: mobile-first friendly, flex/grid, a breakpoint at 600px.
- `npm run lint` must pass with no warnings.

### Folder structure (`frontend/src`)

```
frontend/
  src/
    api/          # client.js (fetch wrapper, ApiError), authApi.js, notesApi.js; the ONLY place that calls fetch
    context/      # AuthContext.js (createContext), AuthProvider.jsx (state + actions)
    components/   # shared UI: Layout, Navbar, ProtectedRoute, PublicOnlyRoute, LoadingScreen
    pages/        # one component per route: Login, Signup, Dashboard, NoteEditor, Profile, NotFound
    hooks/        # custom hooks, e.g. useAuth()
    utils/        # small helpers, e.g. tokenStorage
    config.js     # the ONLY file that reads import.meta.env
    App.jsx       # routes
    main.jsx      # mounts the app
    index.css     # global styles + CSS variables
  test/           # Jest setup, polyfills, mocks and helpers (tests themselves live next to the code)
```

- Files that export a React component are `.jsx` and export only components (react-refresh lint rule).
  Contexts, hooks and helpers live in their own `.js` files.

### Routes

| Path | Access |
|---|---|
| `/login`, `/signup` | public; logged-in users are redirected to `/` (`PublicOnlyRoute`) |
| `/`, `/notes/new`, `/notes/:id`, `/profile` | protected; logged-out users are redirected to `/login` (`ProtectedRoute`) |
| `*` | 404 page |

### API access

- Components and pages **never call `fetch` directly**. They use `authApi` / `notesApi`, which use `api` from `src/api/client.js`.
- `client.js`:
  - prefixes the path with `API_URL`
  - sends JSON and adds `Authorization: Bearer <token>` when a token is stored (`auth: false` turns that off, used for login and signup)
  - parses the JSON response
  - throws `ApiError` (`status`, `message`, `requestId`) for every error; `status` 0 means the server could not be reached
- **On a 401 from a call that sent a token**, the client clears the token and calls the unauthorized handler. `AuthProvider` registers that handler; it clears the session and navigates to `/login`. A 401 from login (wrong password) does not log anyone out.
- Show `error.message` to the user (it is safe, it comes from the backend). For unexpected errors, also show `requestId` so the error can be found in the backend logs.
- `API_URL` comes from `VITE_API_URL`, with fallback `/api`. In development the Vite proxy forwards `/api` to `http://localhost:5000`, so there are no CORS issues.
- `frontend/.env` is optional and git-ignored. `VITE_*` values end up in the public bundle, so **never put secrets in them**.
- **Only `src/config.js` may use `import.meta.env`.** Jest can't run `import.meta`, and `test/setupTests.js` mocks that one file.

### Auth

- State lives in `AuthProvider` and is read with `useAuth()`. It provides `user`, `token`, `isAuthenticated`, `initializing`, `login()`, `signup()` and `logout()`.
- On startup, if a token is stored, it loads the user with `GET /api/auth/me`. If that fails, the session is cleared.
- `logout()` calls `POST /api/auth/logout`, then **always** clears the local session, even if the call fails.
- The token is stored in `localStorage` under the single key `notesApp.token`, through `utils/tokenStorage.js` (wrapped in try/catch).
- **Known trade-off:** any script running on the page can read `localStorage`, so an XSS bug could steal the token. Mitigations:
  - The backend sanitizes all note HTML before saving.
  - The frontend **never uses `dangerouslySetInnerHTML`** with content that wasn't sanitized by the server.
  - Saved note HTML is rendered through TipTap (read-only editor), or as plain text for previews.
  - No other third-party scripts are loaded.

### Rich text editor (TipTap v3)

- Packages: `@tiptap/react`, `@tiptap/pm`, `@tiptap/starter-kit`.
  - In v3, **StarterKit already includes Link and Underline.** Configure them through `StarterKit.configure({ link: {...}, underline: {...} })`.
  - Don't install or register `@tiptap/extension-link` or `@tiptap/extension-underline` separately; that gives a "duplicate extension" error.
- The editor output must stay within the backend `sanitize-html` allow-list:
  - allowed tags: `p, br, strong, em, u, s, h1–h3, ul, ol, li, blockquote, code, pre, a, span`
  - links: only `http`, `https` and `mailto`
- So configure StarterKit with:
  - `heading: { levels: [1, 2, 3] }`
  - `horizontalRule: false` (no `<hr>`)
  - `link: { openOnClick: false, autolink: true, defaultProtocol: 'https', protocols: ['http', 'https', 'mailto'] }`
  - Don't add image, table or other extensions whose tags the backend would strip.
- The server is the source of truth: after saving, show the `content` returned by the API, not the local editor HTML.
- The editor lives in `components/RichTextEditor.jsx`. Its toolbar is the named export `EditorToolbar`, which can be tested with a fake editor.
- `NoteEditorPage` is lazy-loaded in `App.jsx`, so TipTap is only downloaded when a note is opened. Keep TipTap imports out of other pages.
- Previews (e.g. `NoteCard`) use `utils/html.js` (`DOMParser` + `textContent`): plain text only.
- Links are checked with `utils/links.js`: http, https and mailto only.
- Confirmations (delete, discard unsaved changes) use `window.confirm`; tests mock it with `jest.spyOn(window, 'confirm')`.

### Tests (Jest + React Testing Library)

- `npm test` runs Jest. `npm run test:coverage` also writes `coverage/lcov.info` for SonarQube.
- Test files sit next to the code: `Something.test.jsx` beside `Something.jsx`.
- Shared setup lives in `test/`:
  - `polyfills.js`: TextEncoder for React Router
  - `setupTests.js`: jest-dom matchers, the `config.js` mock, clearing localStorage
  - `mocks/` and `helpers/`, e.g. `fetchMock.js`
- Config: `jest.config.cjs` (jsdom; CSS → `identity-obj-proxy`; images → `test/mocks/fileMock.js`) and `babel.config.cjs`.
- Test behaviour the way a user sees it:
  - Query by role or label (`getByRole`, `getByLabelText`), and use `userEvent` for interactions.
  - Mock the API layer (`jest.mock('../api/authApi')`) or `global.fetch` (`test/helpers/fetchMock.js`). Never call the real backend.
- Wrap components that use routing in `MemoryRouter`, and components that use auth in `AuthContext.Provider` or `AuthProvider`.
- `resetMocks` and `restoreMocks` are on, so every test starts with fresh mocks. Set each mock's return value inside the test that needs it. localStorage is cleared after each test.
- Full-app page tests use `renderApp([url])` from `test/helpers/renderApp.jsx` (real routes and AuthProvider, API layer mocked).
  - For a logged-in start: `tokenStorage.set('jwt')` plus `authApi.me.mockResolvedValue(user)`.
  - Mock every API the rendered pages call, e.g. `notesApi.list` whenever the dashboard is shown.
- Page tests replace `RichTextEditor` with a `<textarea>` via `jest.mock` (TipTap can't be typed into in jsdom). The real editor is covered in `RichTextEditor.test.jsx`.

## Code quality (SonarQube Cloud)

- **Config:** `sonar-project.properties` in the repo root sets:
  - organization `laibaamir657-blip`, project key `laibaamir657-blip_cohort-10-mern-18417-laiba`, host `https://sonarcloud.io`
  - sources, tests, exclusions and the coverage report paths

  When you add a new source or test folder, update `sonar.sources` / `sonar.tests` / `sonar.test.inclusions` too.
- **Root `package.json`** (tooling only, `private: true`):
  - `npm run test:all`: backend and frontend coverage, then `scripts/fix-lcov-paths.js`, which makes the LCOV paths repo-root relative. Without it, SonarQube shows 0% coverage.
  - `npm run sonar`: `scripts/sonar.js` runs `@sonar/scan` with `sonar.branch.name` = the current git branch.
- **The token is only ever read from the `SONAR_TOKEN` environment variable**, which the user sets with `set SONAR_TOKEN=...` in cmd.
  - Never ask for it, print it, or write it to any file.
  - Never run `npm run sonar` yourself.
- Keep the coverage exclusions in sync in three places: `.c8rc.json`, `jest.config.cjs` and `sonar.coverage.exclusions`.

## How to work with me

- I'm learning. **Work in small steps** and do **only what the current prompt asks**. Don't jump ahead.
- After each step, **explain briefly and simply** what you created and why, and **tell me how to test it** (cmd commands).
- **Never ask me to paste my real password or secrets into the chat.** Tell me which `.env` key to fill in myself.
- **Ask before running anything destructive**: deleting files, dropping tables or databases, force-pushing, `git reset --hard`, `npm audit fix --force`, and similar.
- **Don't commit or push unless I ask.**
