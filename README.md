# cohort-10-mern-18417-laiba

Cohort 10 — MERN (NodeJS + ReactJS) assignment for Laiba Amir: a full-stack **Notes App**.

## Overview

Users sign up, log in and manage their own notes with a rich text editor. The stack is MERN-style, with
**MySQL** in place of MongoDB.

| Feature | Status |
|---|---|
| Sign up, log in, log out, "who am I" (JWT auth) | Done (backend) |
| Create, read, update, delete and search your own notes | Done (backend) |
| Rich text notes (HTML, sanitized on the server) | Done (backend) |
| Structured logging with Pino (requests, errors, user activity) | Done |
| Global error handling with clean JSON errors | Done |
| Backend tests: Mocha, Chai, Sinon, Supertest, coverage with c8 | Done |
| Frontend: React (Vite), React Router, rich text editor | In progress |
| Frontend tests: Jest + React Testing Library | In progress |
| SonarQube code quality analysis | In progress |

## Tech stack

**Backend**

- Node.js + Express 5 (CommonJS)
- MySQL 8 via `mysql2/promise` (no ORM, parameterized queries only)
- Auth: `jsonwebtoken` (JWT, HS256) and `bcryptjs` (password hashing)
- Logging: `pino` and `pino-http` (`pino-pretty` in development)
- Security: `sanitize-html`, `express-rate-limit`, `cors`
- Config: `dotenv`
- Tests: Mocha, Chai v4, Sinon, Supertest, c8 (coverage)

**Frontend** (in progress): React (Vite), React Router, a rich text editor, Jest and React Testing Library.

**Quality and workflow:** Git feature branches, Pull Requests reviewed by CodeRabbit, SonarQube (in progress).

## Project structure

```
cohort-10-mern-18417-laiba/
├── backend/
│   ├── database/
│   │   └── schema.sql          # creates database notes_app with tables users and notes
│   ├── scripts/
│   │   └── check-db.js         # npm run db:check: test the MySQL connection
│   ├── src/
│   │   ├── config/             # env.js (validated config), db.js (MySQL pool), logger.js (Pino)
│   │   ├── routes/             # URL + middleware → controller
│   │   ├── controllers/        # req/res only: read input, call a service, send the response
│   │   ├── services/           # business logic: hashing, JWT, ownership, sanitizing, logging activity
│   │   ├── repositories/       # all SQL; every notes query is scoped by user_id
│   │   ├── middlewares/        # auth, validation, rate limiting, request logging, 404, error handler
│   │   ├── utils/              # AppError classes, HTML sanitizer
│   │   ├── app.js              # builds and exports the Express app (used by tests)
│   │   └── server.js           # starts the server, graceful shutdown
│   ├── test/                   # Mocha tests, mirroring src/ (+ integration/)
│   ├── .env.example            # all settings, with placeholder values
│   ├── .mocharc.json           # Mocha config
│   ├── .c8rc.json              # coverage config
│   └── package.json
├── frontend/                   # React app (in progress)
├── .coderabbit.yaml
└── README.md
```

A request flows through the layers like this:

```
route → middlewares (rate limit, auth, validate) → controller → service → repository → MySQL
                                     errors from any layer → global error handler → JSON
```

## Backend setup (Windows, cmd)

### Prerequisites

- [Node.js](https://nodejs.org/) **22.12.0 or newer** (required by `sanitize-html`; developed on Node 24)
- [MySQL](https://dev.mysql.com/downloads/) 8, running locally, with the `mysql` command-line client

### 1. Install dependencies

```cmd
cd backend
npm install
```

### 2. Create the database

MySQL asks for your password; type it there.

```cmd
mysql -u root -p < database\schema.sql
```

If `mysql` is not recognized, use the full path (adjust the version folder):

```cmd
"C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe" -u root -p < database\schema.sql
```

The script uses `CREATE ... IF NOT EXISTS`, so it is safe to run again.

### 3. Create your `.env`

```cmd
copy .env.example .env
```

Open `backend\.env` and fill in at least:

| Variable | What to put |
|---|---|
| `DB_PASSWORD` | Your MySQL password |
| `JWT_SECRET` | A long random string (see below) |

Generate a strong JWT secret:

```cmd
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

The other values have working defaults for local development. All settings:

| Variable | Default / example | Required |
|---|---|---|
| `PORT` | `5000` | no |
| `NODE_ENV` | `development` | no |
| `DB_HOST` | `localhost` | yes |
| `DB_PORT` | `3306` | no |
| `DB_USER` | `root` | yes |
| `DB_PASSWORD` | — | yes |
| `DB_NAME` | `notes_app` | yes |
| `JWT_SECRET` | — | yes |
| `JWT_EXPIRES_IN` | `1d` | no |
| `LOG_LEVEL` | `info` | no |
| `CLIENT_URL` | `http://localhost:5173` (allowed CORS origin) | no |

The server stops at startup with a clear message if a required value is missing.

> **Never commit `.env`.** It is git-ignored. Only `.env.example`, with placeholder values, is committed.

### 4. Check the database connection

```cmd
npm run db:check
```

Expected output:

```
OK: connected to MySQL at localhost:3306 as "root", database "notes_app".
Tables: notes, users
```

### 5. Start the server

```cmd
npm run dev
```

The API runs at `http://localhost:5000`. `npm run dev` restarts on file changes (nodemon); `npm start` runs
it without watching. Press Ctrl+C to stop. The server stops accepting new requests, finishes open ones
and closes the DB pool. This graceful shutdown has a **10-second deadline**: if it takes longer, the
process is force-exited. A forced exit may interrupt requests that are still running and the DB pool
cleanup.

### npm scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start with nodemon (auto-restart) |
| `npm start` | Start with node |
| `npm run db:check` | Test the MySQL connection and list tables |
| `npm test` | Run all tests |
| `npm run test:coverage` | Run tests with a coverage report (text + `coverage/lcov.info`) |

## API reference

Base URL: `http://localhost:5000`. All request and response bodies are JSON.
Protected routes need the header `Authorization: Bearer <token>`, using the token from signup or login.

### Health

| Method | Path | Auth | Body | Success | Errors |
|---|---|---|---|---|---|
| GET | `/api/health` | no | — | `200 { status: "ok", database: "up" }` | `503 { status: "error", database: "down" }` |

### Auth (`/api/auth`)

| Method | Path | Auth | Body | Success | Common errors |
|---|---|---|---|---|---|
| POST | `/api/auth/signup` | no | `{ name, email, password }` | `201 { user, token }` | `400` invalid input, `409` email already registered, `429` too many attempts |
| POST | `/api/auth/login` | no | `{ email, password }` | `200 { user, token }` | `400` invalid input, `401` invalid email or password, `429` too many attempts |
| POST | `/api/auth/logout` | yes | — | `200 { message }` | `401` |
| GET | `/api/auth/me` | yes | — | `200 { user }` | `401` |

`user` is `{ id, name, email, createdAt, updatedAt }`. It never contains the password hash.

Validation rules:

- `name`: 1–100 characters.
- `email`: valid format, max 255 characters. It is stored lowercase and trimmed.
- `password`: at least 8 characters, at most 72 bytes in UTF-8 (bcrypt's limit). Plain letters and digits
  are 1 byte each; accented letters and emoji take 2–4 bytes, so such passwords can be shorter than 72 characters.

JWT is stateless, so logout is done on the client by deleting the token. The endpoint records the logout
in the logs.

### Notes (`/api/notes`), all routes need auth

| Method | Path | Body / query | Success | Common errors |
|---|---|---|---|---|
| GET | `/api/notes` | optional `?search=text` | `200 { notes: [...] }` | `400` search too long, `401` |
| GET | `/api/notes/:id` | — | `200 { note }` | `400` bad id, `401`, `404` |
| POST | `/api/notes` | `{ title, content }` | `201 { note }` | `400` invalid input, `401` |
| PUT | `/api/notes/:id` | `{ title, content }` | `200 { note }` | `400`, `401`, `404` |
| DELETE | `/api/notes/:id` | — | `204` (no body) | `400` bad id, `401`, `404` |

`note` is `{ id, title, content, createdAt, updatedAt }`. Notes are listed with the most recently updated first.

- **Search** matches the title or content, case-insensitive, max 100 characters. `%` and `_` are searched literally.
- **`title`** is required, 1–255 characters, and trimmed.
- **`content`** is optional rich text HTML, max 500 KB. It is sanitized before saving.
- **`:id`** must be a positive integer.
- **PUT replaces the note:** if `content` is left out, it becomes empty.
- **404 for other users' notes:** a note that doesn't exist and a note owned by another user both return
  the same `404 Note not found`, so the API never reveals that someone else's note exists.

### Example (cmd)

```cmd
curl -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"test@example.com\",\"password\":\"<your test password>\"}"
set TOKEN=<token from the response>
curl http://localhost:5000/api/notes -H "Authorization: Bearer %TOKEN%"
```

## Errors and request IDs

Every error has the same shape:

```json
{
  "error": {
    "message": "Note not found",
    "requestId": "2959315a-1458-436a-ae14-40f815e6ca9d"
  }
}
```

| Status | When |
|---|---|
| `400` | Invalid input, invalid JSON body, bad id |
| `401` | Missing, invalid or expired token; wrong email or password. Includes the header `WWW-Authenticate: Bearer realm="notes-api"` |
| `404` | Unknown route, or note not found |
| `409` | Email already registered |
| `413` | Request body larger than 1 MB |
| `429` | Too many signup or login attempts |
| `500` | Unexpected error: always the generic message `Internal server error` |

Stack traces, SQL errors and other internal details are **never** sent to the client. They go to the
server logs only.

**`X-Request-Id`:** every response carries an `X-Request-Id` header. The same id appears in the error body
(`requestId`), in the HTTP request log line and in the error log line for that request, so a reported
error can be found in the logs quickly. User activity logs (`auth.*`, `note.*`) do not carry the request
id; they are linked by `userId` and `noteId`. A client may send its own `X-Request-Id` (letters, digits, `-`, `_`, max 64 characters);
otherwise the server generates a UUID.

## Logging

Logging uses **Pino**. In development the output is pretty and coloured; in other environments it is JSON,
one line per event. Logging is silent in tests. The level is set with `LOG_LEVEL`.

What is logged:

- **Every HTTP request and response** (pino-http): method, URL, status, duration and request id.
  Successful responses are logged at `info`, 4xx at `warn`, 5xx at `error`.
- **Errors**: 5xx with full details (stack, error code); 4xx with a short message.
- **User activity events**:

  | Event | Fields |
  |---|---|
  | `auth.signup` | `userId` |
  | `auth.login` | `userId` |
  | `auth.login_failed` | `email`, `reason` |
  | `auth.logout` | `userId` |
  | `note.create` | `userId`, `noteId` |
  | `note.update` | `userId`, `noteId` |
  | `note.delete` | `userId`, `noteId` |

What is **never** logged:

- Passwords and password hashes.
- JWTs and tokens, the `Authorization` header and cookies. These are redacted as `[REDACTED]`.
- Note content.

## Security

- **Passwords:** hashed with bcrypt (cost 12) and never stored or returned in plain text.
  Login returns the same `Invalid email or password` for an unknown email and a wrong password. It also
  takes about the same time in both cases, so attackers can't find out which emails are registered.
- **JWT:** signed with HS256 and a secret from `.env`, with an expiry (`JWT_EXPIRES_IN`). Only HS256 is
  accepted when verifying.
- **Per-user data:** every notes query includes `user_id = ?` with the logged-in user's id, taken from
  the token, never from the request body. Other users' notes return `404`.
- **SQL injection:** all queries use parameterized placeholders (`?`). SQL is never built from user input.
- **Stored XSS:** note HTML is cleaned with `sanitize-html` before saving.
  - Allowed: basic formatting tags (`p`, `strong`, `em`, `h1`–`h3`, lists, `blockquote`, `code`, links and similar).
  - Removed: scripts, iframes, images, event handlers (`onclick` …) and `style`.
  - Links: only `http`, `https` and `mailto` are kept. Links opening in a new tab get `rel="noopener noreferrer"`.
- **Brute force:** signup and login are each limited to 10 requests per 15 minutes per IP (`429`).
- **Input validation:** all input is validated before it reaches the business logic, and the request
  body is limited to 1 MB.
- **Secrets:** only in `backend/.env`, which is git-ignored. The app refuses to start if one is missing.
- **CORS:** only the frontend origin (`CLIENT_URL`) is allowed.

## Testing

```cmd
cd backend
npm test
npm run test:coverage
```

- **`npm test`** runs all Mocha tests (`test/**/*.test.js`).
- **`npm run test:coverage`** also prints a coverage table. It writes `coverage/lcov.info` (for SonarQube)
  and an HTML report you can open with `start coverage\lcov-report\index.html`.

Current result: **107 passing**, about **99% line coverage** of `backend/src`. `server.js` is excluded
because it only starts the server.

What is tested:

| Folder | Tests |
|---|---|
| `test/repositories` | SQL uses `?` placeholders and the right params, notes queries always include `user_id`, LIKE wildcards are escaped, return values are correct |
| `test/services` | Password hashing, no `password_hash` in results, `409` duplicate email (including a race condition), same `401` for wrong password and unknown email, JWT valid/expired/forged, HTML sanitizing, `404` for missing or other users' notes |
| `test/controllers` | Correct status codes and JSON, only expected fields passed on |
| `test/middlewares` | `requireAuth`, all validation edge cases, error handler (no stack or SQL leaked), 404 handler |
| `test/utils`, `test/config` | Sanitizer XSS cases, error classes, config defaults and missing variables |
| `test/integration` | Real HTTP requests with Supertest through the whole app: signup → login → create → list → another user gets `404` → delete `204`; health `200` / `503`; invalid JSON; request ids |

**No real database is needed.**

- `test/setup.js` sets `NODE_ENV=test` and dummy configuration values before the app loads, so the real
  `.env` secrets are never used and logging is silent.
- Unit tests replace the layer below with Sinon stubs: the MySQL pool, the repositories, or the services.
- Integration tests use in-memory fake repositories that behave like the real SQL, including the
  `user_id` checks.
- Every test file calls `sinon.restore()` after each test.

## Git workflow

1. **Fork.** This repository is a fork of the cohort repository
   (`10pshine-cohort-10/cohort-10-mern-18417-laiba`). Work is pushed to the fork (`origin`).
2. **Feature branches.** Each piece of work gets its own branch from `main`, for example
   `feature/project-setup` or `feature/notes-frontend`. Nobody commits directly to `main`.
3. **Pull Requests.** Each branch is merged through a Pull Request with a short description of what
   changed and how to test it.
4. **CodeRabbit review.** CodeRabbit reviews every PR automatically (see `.coderabbit.yaml`).
   All **HIGH** and **CRITICAL** findings must be fixed before the PR is merged.
5. **Checks before a PR.** Run `npm test` and make sure all tests pass. Never commit `.env` or other secrets.
