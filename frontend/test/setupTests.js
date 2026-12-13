// Runs before every test file (setupFilesAfterEnv in jest.config.cjs).
import '@testing-library/jest-dom';

// src/config.js uses import.meta.env, which Jest can't run. Replace it everywhere.
jest.mock('../src/config.js', () => ({
  API_URL: '/api',
  TOKEN_STORAGE_KEY: 'notesApp.token',
}));

afterEach(() => {
  window.localStorage.clear();
});
