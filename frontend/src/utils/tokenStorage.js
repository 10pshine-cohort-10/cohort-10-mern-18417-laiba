import { TOKEN_STORAGE_KEY } from '../config';

// Small wrapper around localStorage. Access can throw (private mode, blocked
// storage), so every call is guarded and the app keeps working without it.
// Known trade-off: a token in localStorage can be read by injected scripts (XSS).
// Mitigation: the server sanitizes note HTML, and we never render unsanitized HTML.

export const tokenStorage = {
  get() {
    try {
      return window.localStorage.getItem(TOKEN_STORAGE_KEY);
    } catch {
      return null;
    }
  },

  set(token) {
    try {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } catch {
      // ignore: the session then only lasts until the page is reloaded
    }
  },

  clear() {
    try {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      // ignore
    }
  },
};
