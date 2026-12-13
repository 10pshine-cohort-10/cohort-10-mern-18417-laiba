// The ONLY file that reads import.meta.env, so Jest can mock this one module
// (see test/setupTests.js). Everything else imports its values from here.
import { trimTrailingSlashes } from './utils/url';

/** Base URL of the backend API. "/api" goes through the Vite dev proxy. */
export const API_URL = trimTrailingSlashes(import.meta.env.VITE_API_URL || '/api');

/** localStorage key that holds the JWT. */
export const TOKEN_STORAGE_KEY = 'notesApp.token';
