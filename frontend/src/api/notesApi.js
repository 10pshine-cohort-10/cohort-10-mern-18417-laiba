import { api } from './client';

// Thin wrappers around the /api/notes endpoints (see the API reference in README.md).
// A note is { id, title, content, createdAt, updatedAt }; content is sanitized HTML.

const notePath = (id) => `/notes/${encodeURIComponent(id)}`;

export const notesApi = {
  /** @returns {Promise<object[]>} newest updated first */
  list: async (search, options) => {
    const query = search?.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
    return (await api.get(`/notes${query}`, options)).notes;
  },

  /** @returns {Promise<object>} */
  get: async (id, options) => (await api.get(notePath(id), options)).note,

  /** @returns {Promise<object>} */
  create: async ({ title, content }) => (await api.post('/notes', { title, content })).note,

  /** @returns {Promise<object>} */
  update: async (id, { title, content }) => (await api.put(notePath(id), { title, content })).note,

  /** @returns {Promise<void>} */
  remove: async (id) => {
    await api.delete(notePath(id));
  },
};
