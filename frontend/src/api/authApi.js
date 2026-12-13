import { api } from './client';

// Thin wrappers around the /api/auth endpoints (see the API reference in README.md).

export const authApi = {
  /** @returns {Promise<{ user: object, token: string }>} */
  signup: ({ name, email, password }) => api.post('/auth/signup', { name, email, password }, { auth: false }),

  /** @returns {Promise<{ user: object, token: string }>} */
  login: ({ email, password }) => api.post('/auth/login', { email, password }, { auth: false }),

  /** @returns {Promise<{ message: string }>} */
  logout: () => api.post('/auth/logout'),

  /** @returns {Promise<object>} the current user */
  me: async () => (await api.get('/auth/me')).user,
};
