// Loaded by Mocha (see .mocharc.json) BEFORE any test file, so before src/config/env.js.
// Tests never use the real database or the real secrets in backend/.env:
// dotenv does not overwrite variables that are already set, so these dummy values win.
// They are set unconditionally, so values from your shell can't change test results.
// Per-test variations belong in loadEnvWith() in test/config/env.test.js.

process.env.NODE_ENV = 'test'; // logger is silent, rate limiter is skipped

const TEST_ENV = {
  PORT: '5001',
  DB_HOST: 'localhost',
  DB_PORT: '3306',
  DB_USER: 'test_user',
  DB_PASSWORD: 'test_password_not_real',
  DB_NAME: 'notes_app_test',
  JWT_SECRET: 'test-jwt-secret-only-for-unit-tests',
  JWT_EXPIRES_IN: '1h',
  LOG_LEVEL: 'silent',
  CLIENT_URL: 'http://localhost:5173',
};

for (const [key, value] of Object.entries(TEST_ENV)) {
  process.env[key] = value;
}
