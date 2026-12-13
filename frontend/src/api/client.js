import { API_URL } from '../config';
import { tokenStorage } from '../utils/tokenStorage';

/** Error thrown for every failed API call. */
export class ApiError extends Error {
  /**
   * @param {string} message  safe message from the server (or a fallback)
   * @param {{ status: number, requestId?: string|null }} details
   *   status 0 means the server could not be reached
   */
  constructor(message, { status, requestId = null }) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.requestId = requestId;
  }
}

// Called when a request that carried a token gets 401 (token expired/invalid).
// AuthProvider registers a handler that clears the session and goes to /login.
let unauthorizedHandler = null;

/**
 * @param {() => void} handler
 * @returns {() => void} function that removes the handler again
 */
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
}

async function parseBody(response) {
  if (response.status === 204) {
    return null;
  }
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return null; // not JSON (e.g. a proxy error page)
  }
}

/**
 * Sends a JSON request to the backend.
 * @param {string} path  e.g. "/notes" (API_URL is prepended)
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {unknown} [options.body]   sent as JSON
 * @param {boolean} [options.auth]   send the stored token (default true)
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<any>} parsed JSON body, or null for empty responses
 * @throws {ApiError}
 */
export async function apiRequest(path, { method = 'GET', body, auth = true, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const token = auth ? tokenStorage.get() : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw err; // caller cancelled on purpose
    }
    throw new ApiError('Cannot reach the server. Please check your connection and try again.', { status: 0 });
  }

  const data = await parseBody(response);

  if (!response.ok) {
    const message = data?.error?.message || `Request failed (${response.status})`;
    const requestId = data?.error?.requestId || response.headers?.get?.('X-Request-Id') || null;

    // Only for calls that sent a token: a 401 from /auth/login (wrong password) must not log anyone out.
    if (response.status === 401 && token) {
      tokenStorage.clear();
      unauthorizedHandler?.();
    }

    throw new ApiError(message, { status: response.status, requestId });
  }

  return data;
}

export const api = {
  get: (path, options) => apiRequest(path, { ...options, method: 'GET' }),
  post: (path, body, options) => apiRequest(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => apiRequest(path, { ...options, method: 'PUT', body }),
  delete: (path, options) => apiRequest(path, { ...options, method: 'DELETE' }),
};
