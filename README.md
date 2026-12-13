# cohort-10-mern-18417-laiba

Cohort 10 — MERN (NodeJS + ReactJS) assignment for Laiba Amir: a full-stack **Notes App**.

## Overview

Users sign up, log in and manage their own notes with a rich text editor. The stack is MERN-style, with
**MySQL** in place of MongoDB.

| Feature | Status |
|---|---|
| Sign up, log in, log out, "who am I" (JWT auth) | Done |
| Create, read, update, delete and search your own notes | Done |
| Rich text notes (TipTap editor, HTML sanitized on the server) | Done |
| Structured logging with Pino (requests, errors, user activity) | Done |
| Global error handling with clean JSON errors | Done |
| Backend tests: Mocha, Chai, Sinon, Supertest, coverage with c8 | Done |
| Frontend: React (Vite), React Router, login/signup, dashboard, editor, profile | Done |
| Frontend tests: Jest + React Testing Library | Done |
| SonarQube Cloud code quality analysis | Done (run manually, see [Code quality](#code-quality-sonarqube)) |

## Tech stack

**Backend**

- Node.js + Express 5 (CommonJS)
- MySQL 8 via `mysql2/promise` (no ORM, parameterized queries only)
- Auth: `jsonwebtoken` (JWT, HS256) and `bcryptjs` (password hashing)
- Logging: `pino` and `pino-http` (`pino-pretty` in development)
- Security: `sanitize-html`, `express-rate-limit`, `cors`
- Config: `dotenv`
- Tests: Mocha, Chai v4, Sinon, Supertest, c8 (coverage)

**Frontend:** React (Vite), React Router, TipTap rich text editor, plain CSS, Jest and React Testing Library.

**Quality and workflow:** Git feature branches, Pull Requests reviewed by CodeRabbit, SonarQube Cloud
(`@sonar/scan`).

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
├── frontend/                   # React app (Vite): src/api, context, components, pages, hooks, utils
├── scripts/
│   ├── sonar.js                # npm run sonar: runs the SonarQube Cloud analysis for the current git branch
│   └── fix-lcov-paths.js       # makes coverage file paths relative to the repo root (for SonarQube)
├── sonar-project.properties    # SonarQube Cloud settings (no token!)
├── package.json                # root tooling only: test:all, sonar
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

### Frontend tests

```cmd
cd frontend
npm test
npm run test:coverage
```

Jest and React Testing Library cover the API client, auth state, routing guards, forms and validators,
the dashboard, the note editor (the toolbar with a fake editor, plus a real TipTap render), and the
profile. The API layer is mocked; no backend is needed.

### All tests at once (from the repo root)

```cmd
npm run test:all
```

This runs the backend and frontend tests with coverage, writes `backend/coverage/lcov.info` and
`frontend/coverage/lcov.info`, and rewrites their file paths so SonarQube can read them.

## Code quality (SonarQube)

The code is analysed with **SonarQube Cloud** (<https://sonarcloud.io>), organization
`laibaamir657-blip`, project `laibaamir657-blip_cohort-10-mern-18417-laiba`. Automatic Analysis is turned
off; the analysis runs from your machine with `npm run sonar`.

| File | Purpose |
|---|---|
| `sonar-project.properties` | Server, organization, project key, which folders are sources and which are tests, exclusions, coverage report paths. Contains **no token**. |
| `package.json` (root) | `@sonar/scan` (downloads its own Java, so Java doesn't need to be installed) and the scripts `test:all` and `sonar`. |
| `scripts/sonar.js` | Checks that `SONAR_TOKEN` is set, reads the current git branch and runs the scanner with `sonar.branch.name=<branch>`. A feature branch is then analysed as that branch and doesn't overwrite `main`. |
| `scripts/fix-lcov-paths.js` | c8 and Jest write paths like `src\app.js`; SonarQube needs `backend/src/app.js`. Without this, coverage would show 0%. |

### Run an analysis (Windows, cmd)

Run everything in the **same cmd window**: a `set` variable only lives in that window.

```cmd
cd C:\path\to\cohort-10-mern-18417-laiba
set SONAR_TOKEN=paste-your-token-here
npm install
npm run test:all
npm run sonar
```

- **`set SONAR_TOKEN=...`:** no quotes and no spaces around `=`. The token is never written to a file.
  Don't commit it, don't paste it into issues or chats. If it leaks, revoke it on sonarcloud.io
  (avatar → **My Account** → **Security**) and generate a new one.
- **`npm install`** (repo root) is only needed the first time. Run it in `backend/` and `frontend/` too,
  if you haven't already.
- **`npm run test:all`** must run before `npm run sonar`, otherwise coverage is 0%.
- **`npm run sonar`:** the first run downloads a Java runtime and the scanner engine (into
  `%USERPROFILE%\.sonar`), so it takes longer. The `.scannerwork/` folder it creates is git-ignored.

In PowerShell, use `$env:SONAR_TOKEN = "paste-your-token-here"` instead of `set`.

### Where to see the results

- Project dashboard: <https://sonarcloud.io/project/overview?id=laibaamir657-blip_cohort-10-mern-18417-laiba>
- A feature branch appears under the **branch selector** at the top of the project page. The scanner also
  prints a direct link at the end of the run.
- Main tabs:
  - **Overview:** quality gate status and new-code metrics.
  - **Issues:** bugs, vulnerabilities, code smells.
  - **Security Hotspots:** code to review by hand.
  - **Measures → Coverage**.

If SonarQube Cloud rejects the branch analysis (branch analysis can depend on your plan and on whether
the repository is public), run the analysis from the `main` branch instead.

### Quality profile and quality gate

- A **quality profile** is the set of **rules** used to analyse a language. SonarQube Cloud's built-in
  JavaScript profile is **"Sonar way"**. It is a curated set of rules for:
  - bugs (e.g. unreachable code, wrong comparisons)
  - vulnerabilities and security hotspots (e.g. unsafe regex, hard-coded secrets)
  - maintainability (e.g. cognitive complexity, duplicated code, unused variables)

  It covers JavaScript **and** JSX/React, so it checks both `backend/` and `frontend/`.
- A **quality gate** is the pass/fail check run on each analysis. The built-in **"Sonar way"** gate
  follows "Clean as You Code": it judges the **new code** (what changed compared to the main branch or the
  previous version), not old code. Its conditions are roughly:
  - no new issues
  - all new security hotspots reviewed
  - coverage on new code at least 80%
  - duplication on new code at most 3%

  The exact list is under **Quality Gates** in your organization.
- On the free plan the built-in "Sonar way" gate is used. Custom quality gates may need a paid plan.

### Create a custom JavaScript quality profile ("Configure rules for JavaScript")

Do this on <https://sonarcloud.io>, logged in as the organization admin:

1. **Open the organization.** Click your avatar (top right) → **My Organizations** → `laibaamir657-blip`.
2. **Quality profiles.** In the organization menu, click **Quality Profiles**.
3. **Copy "Sonar way".**
   1. Scroll to the **JavaScript** section.
   2. In the **Sonar way** row (marked *Built-in*), click the **⋮** (or ⚙) menu → **Copy**.
   3. Enter the name `Notes App way` and click **Copy**. The new profile page opens.
   4. Alternative: **Extend** instead of **Copy** creates a child profile that automatically receives
      future Sonar way updates.
4. **Add extra rules.**
   1. On the new profile's page, click **Activate More**. The rules page opens, showing JavaScript rules
      that are not active yet in this profile.
   2. Type a rule name in the search box, click the rule, then **Activate** (keep or choose the severity)
      → **Activate**.
   3. Rules that are useful for this project:

      | Rule (search for the name) | Key | Why |
      |---|---|---|
      | Console logging should not be used | `javascript:S2228` | The backend logs with Pino; stray `console.log` calls shouldn't ship. The `backend/scripts/check-db.js` tool prints to the console on purpose: mark those issues as **Accepted**. |
      | Cyclomatic Complexity of functions should not be too high | `javascript:S1541` | Keeps functions small and testable (default threshold 10). |
      | Functions should not have too many lines of code | `javascript:S138` | Same idea; you can lower the default (e.g. to 80) in the activation dialog. |
      | Functions should not be nested too deeply | `javascript:S2004` | Avoids deeply nested callbacks. |
      | Expressions should not be too complex | `javascript:S1067` | Long `&&` / `\|\|` chains are hard to read. |

5. **Use it for this project.** Either:
   - **Default for the whole organization:** on the **Quality Profiles** page, in the JavaScript section,
     open the **⋮** menu of `Notes App way` → **Set as Default**; or
   - **Only this project:** open the project → **Administration** (bottom of the left menu, or the ⋮ menu)
     → **Quality Profiles** → in the **JavaScript** row choose `Notes App way`.
6. **Re-run the analysis** (`npm run test:all`, then `npm run sonar`). The project's **Information** page
   shows which profile was used.

If a menu item is greyed out, your role or plan doesn't allow it. The built-in "Sonar way" profile is
then still used.

## Git workflow

1. **Fork.** This repository is a fork of the cohort repository
   (`10pshine-cohort-10/cohort-10-mern-18417-laiba`). Work is pushed to the fork (`origin`).
2. **Feature branches.** Each piece of work gets its own branch from `main`, for example
   `feature/project-setup` or `feature/notes-frontend`. Nobody commits directly to `main`.
3. **Pull Requests.** Each branch is merged through a Pull Request with a short description of what
   changed and how to test it.
4. **CodeRabbit review.** CodeRabbit reviews every PR automatically (see `.coderabbit.yaml`).
   All **HIGH** and **CRITICAL** findings must be fixed before the PR is merged.
5. **Checks before a PR.** Run `npm run test:all` (all tests must pass) and `npm run lint` in `frontend/`.
   Optionally run `npm run sonar` and check the quality gate. Never commit `.env`, tokens or other secrets.
