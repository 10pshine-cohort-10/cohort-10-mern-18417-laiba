const logger = require('../config/logger');
const noteRepository = require('../repositories/noteRepository');
const { NotFoundError } = require('../utils/AppError');
const { sanitizeRichText } = require('../utils/sanitize');

// Same message for "doesn't exist" and "belongs to someone else",
// so users can't discover other users' notes.
const NOT_FOUND_MESSAGE = 'Note not found';

// DB row (snake_case) -> API object (camelCase). user_id is not exposed.
function toNote(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function cleanInput({ title, content }) {
  return {
    title: String(title).trim(),
    content: sanitizeRichText(content ?? ''),
  };
}

async function listNotes(userId, search) {
  const term = typeof search === 'string' ? search.trim() : '';
  const rows = await noteRepository.findAllByUser(userId, term || undefined);
  return rows.map(toNote);
}

async function getNote(userId, noteId) {
  const row = await noteRepository.findByIdForUser(noteId, userId);
  if (!row) {
    throw new NotFoundError(NOT_FOUND_MESSAGE);
  }
  return toNote(row);
}

async function createNote(userId, input) {
  const { title, content } = cleanInput(input);
  const noteId = await noteRepository.create({ userId, title, content });

  logger.info({ event: 'note.create', userId, noteId }, 'Note created');

  return getNote(userId, noteId);
}

// PUT = full replace: a missing content becomes an empty note body.
async function updateNote(userId, noteId, input) {
  const { title, content } = cleanInput(input);
  const updated = await noteRepository.updateForUser(noteId, userId, { title, content });
  if (!updated) {
    throw new NotFoundError(NOT_FOUND_MESSAGE);
  }

  logger.info({ event: 'note.update', userId, noteId }, 'Note updated');

  return getNote(userId, noteId);
}

async function deleteNote(userId, noteId) {
  const deleted = await noteRepository.deleteForUser(noteId, userId);
  if (!deleted) {
    throw new NotFoundError(NOT_FOUND_MESSAGE);
  }

  logger.info({ event: 'note.delete', userId, noteId }, 'Note deleted');
}

module.exports = {
  listNotes,
  getNote,
  createNote,
  updateNote,
  deleteNote,
  toNote,
};
