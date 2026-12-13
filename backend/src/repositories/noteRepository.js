const pool = require('../config/db');

const COLUMNS = 'id, user_id, title, content, created_at, updated_at';

// In LIKE, % and _ are wildcards. We escape them (and the escape char "!" itself)
// so a search for "50%" finds the text "50%" and not "50 anything".
function escapeLike(text) {
  return text.replace(/[!%_]/g, (char) => `!${char}`);
}

/**
 * All notes of one user, newest updated first. Optional search in title/content.
 * @returns {Promise<object[]>}
 */
async function findAllByUser(userId, search) {
  let sql = `SELECT ${COLUMNS} FROM notes WHERE user_id = ?`;
  const params = [userId];

  if (search) {
    const pattern = `%${escapeLike(search)}%`;
    sql += " AND (title LIKE ? ESCAPE '!' OR content LIKE ? ESCAPE '!')";
    params.push(pattern, pattern);
  }

  sql += ' ORDER BY updated_at DESC, id DESC';

  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * @returns {Promise<object|null>} null if the note doesn't exist OR belongs to another user
 */
async function findByIdForUser(id, userId) {
  const [rows] = await pool.execute(`SELECT ${COLUMNS} FROM notes WHERE id = ? AND user_id = ? LIMIT 1`, [
    id,
    userId,
  ]);
  return rows[0] || null;
}

/**
 * @returns {Promise<number>} the new note's id
 */
async function create({ userId, title, content }) {
  const [result] = await pool.execute('INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)', [
    userId,
    title,
    content,
  ]);
  return result.insertId;
}

/**
 * @returns {Promise<boolean>} true if a note of this user was found and updated
 */
async function updateForUser(id, userId, { title, content }) {
  const [result] = await pool.execute('UPDATE notes SET title = ?, content = ? WHERE id = ? AND user_id = ?', [
    title,
    content,
    id,
    userId,
  ]);
  return result.affectedRows > 0;
}

/**
 * @returns {Promise<boolean>} true if a note of this user was deleted
 */
async function deleteForUser(id, userId) {
  const [result] = await pool.execute('DELETE FROM notes WHERE id = ? AND user_id = ?', [id, userId]);
  return result.affectedRows > 0;
}

module.exports = {
  findAllByUser,
  findByIdForUser,
  create,
  updateForUser,
  deleteForUser,
  escapeLike,
};
