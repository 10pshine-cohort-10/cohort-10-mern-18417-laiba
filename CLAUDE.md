# CLAUDE.md

Context and rules for working on this repo. Follow them in every step.

## Project

A full-stack **Notes App** (MERN-style, but with MySQL instead of MongoDB), built as an internship assignment.

- Users can sign up, log in and log out.
- Logged-in users can create, edit and delete **their own** notes, using a rich text editor.

Repo layout:

- `backend/`: Node.js + Express API (exists)
- `frontend/`: React app created with Vite (comes later)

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

## How to work with me

- I'm learning. **Work in small steps** and do **only what the current prompt asks**. Don't jump ahead.
- After each step, **explain briefly and simply** what you created and why, and **tell me how to test it** (cmd commands).
- **Never ask me to paste my real password or secrets into the chat.** Tell me which `.env` key to fill in myself.
- **Ask before running anything destructive**: deleting files, dropping tables or databases, force-pushing, `git reset --hard`, `npm audit fix --force`, and similar.
- **Don't commit or push unless I ask.**
