const pool = require('../config/db');

// Columns that are safe to return to the client (no password_hash).
const PUBLIC_COLUMNS = 'id, name, email, created_at, updated_at';

/**
 * Used for login: includes password_hash so the service can compare it.
 * @returns {Promise<object|null>}
 */
async function findByEmail(email) {
  const [rows] = await pool.execute(
    'SELECT id, name, email, password_hash, created_at, updated_at FROM users WHERE email = ? LIMIT 1',
    [email]
  );
  return rows[0] || null;
}

/**
 * Never selects password_hash.
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const [rows] = await pool.execute(`SELECT ${PUBLIC_COLUMNS} FROM users WHERE id = ? LIMIT 1`, [id]);
  return rows[0] || null;
}

/**
 * @returns {Promise<number>} the new user's id
 */
async function create({ name, email, passwordHash }) {
  const [result] = await pool.execute('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [
    name,
    email,
    passwordHash,
  ]);
  return result.insertId;
}

module.exports = { findByEmail, findById, create };
