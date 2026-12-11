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
  const now = () => new Date();
  const withoutHash = ({ password_hash: _hash, ...rest }) => rest;

  sinon.stub(userRepository, 'findByEmail').callsFake(async (email) => users.find((u) => u.email === email) || null);
  sinon.stub(userRepository, 'findById').callsFake(async (id) => {
    const user = users.find((u) => u.id === id);
    return user ? withoutHash(user) : null;
  });
  sinon.stub(userRepository, 'create').callsFake(async ({ name, email, passwordHash }) => {
    const id = users.length + 1;
    users.push({ id, name, email, password_hash: passwordHash, created_at: now(), updated_at: now() });
    return id;
  });

  const findNote = (id, userId) => notes.find((n) => n.id === id && n.user_id === userId);

  sinon.stub(noteRepository, 'findAllByUser').callsFake(async (userId, search) =>
    notes.filter((n) => n.user_id === userId && (!search || n.title.includes(search) || n.content.includes(search)))
  );
  sinon.stub(noteRepository, 'findByIdForUser').callsFake(async (id, userId) => findNote(id, userId) || null);
  sinon.stub(noteRepository, 'create').callsFake(async ({ userId, title, content }) => {
    const id = notes.length + 1;
    notes.push({ id, user_id: userId, title, content, created_at: now(), updated_at: now() });
    return id;
  });
  sinon.stub(noteRepository, 'updateForUser').callsFake(async (id, userId, { title, content }) => {
    const note = findNote(id, userId);
    if (!note) return false;
    Object.assign(note, { title, content, updated_at: now() });
    return true;
  });
  sinon.stub(noteRepository, 'deleteForUser').callsFake(async (id, userId) => {
    const index = notes.findIndex((n) => n.id === id && n.user_id === userId);
    if (index === -1) return false;
    notes.splice(index, 1);
    return true;
  });

  return { users, notes };
}

module.exports = { installInMemoryRepos };
