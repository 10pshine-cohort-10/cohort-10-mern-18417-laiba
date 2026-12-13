const sinon = require('sinon');
const userRepository = require('../../src/repositories/userRepository');
const noteRepository = require('../../src/repositories/noteRepository');

/**
 * Replaces both repositories with an in-memory fake that behaves like the real
 * SQL (including user_id scoping), so integration tests need no database.
 * Call sinon.restore() afterwards.
 */
function installInMemoryRepos() {
  const users = [];
  const notes = [];
  // Like AUTO_INCREMENT: ids keep growing and are never reused after a delete.
  let lastUserId = 0;
  let lastNoteId = 0;
  const now = () => new Date();
  const withoutHash = ({ password_hash: _hash, ...rest }) => rest;

  sinon.stub(userRepository, 'findByEmail').callsFake(async (email) => users.find((u) => u.email === email) || null);
  sinon.stub(userRepository, 'findById').callsFake(async (id) => {
    const user = users.find((u) => u.id === id);
    return user ? withoutHash(user) : null;
  });
  sinon.stub(userRepository, 'create').callsFake(async ({ name, email, passwordHash }) => {
    lastUserId += 1;
    const id = lastUserId;
    users.push({ id, name, email, password_hash: passwordHash, created_at: now(), updated_at: now() });
    return id;
  });

  const findNote = (id, userId) => notes.find((n) => n.id === id && n.user_id === userId);

  // Case-insensitive, like LIKE with MySQL's utf8mb4_unicode_ci collation.
  const contains = (text, search) => text.toLowerCase().includes(search.toLowerCase());

  sinon.stub(noteRepository, 'findAllByUser').callsFake(async (userId, search) =>
    notes
      .filter((n) => n.user_id === userId && (!search || contains(n.title, search) || contains(n.content, search)))
      // Same order as the SQL: ORDER BY updated_at DESC, id DESC (sorts the filtered copy only)
      .sort((a, b) => b.updated_at - a.updated_at || b.id - a.id)
  );
  sinon.stub(noteRepository, 'findByIdForUser').callsFake(async (id, userId) => findNote(id, userId) || null);
  sinon.stub(noteRepository, 'create').callsFake(async ({ userId, title, content }) => {
    lastNoteId += 1;
    const id = lastNoteId;
    notes.push({ id, user_id: userId, title, content, created_at: now(), updated_at: now() });
    return id;
  });
  sinon.stub(noteRepository, 'updateForUser').callsFake(async (id, userId, { title, content }) => {
    const note = findNote(id, userId);
    if (!note) {
      return false;
    }
    Object.assign(note, { title, content, updated_at: now() });
    return true;
  });
  sinon.stub(noteRepository, 'deleteForUser').callsFake(async (id, userId) => {
    const index = notes.findIndex((n) => n.id === id && n.user_id === userId);
    if (index === -1) {
      return false;
    }
    notes.splice(index, 1);
    return true;
  });

  return { users, notes };
}

module.exports = { installInMemoryRepos };
