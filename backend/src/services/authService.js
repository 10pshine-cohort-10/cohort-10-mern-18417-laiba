const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const config = require('../config/env');
const logger = require('../config/logger');
const userRepository = require('../repositories/userRepository');
const { ConflictError, UnauthorizedError } = require('../utils/AppError');

const BCRYPT_COST = 12;
const JWT_ALGORITHM = 'HS256';
const INVALID_CREDENTIALS = 'Invalid email or password';

// A real bcrypt hash (cost 12) of a throwaway string. When the email is unknown we
// still run bcrypt.compare against this, so the response takes the same time as a
// wrong password and attackers can't tell which emails are registered.
const DUMMY_HASH = '$2b$12$KMEU6pcl.xpnHxvSIQosy.xVqMilOQM6Rnse7EI6fOxTCIAw3hNFm';

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

// Shape sent to the client. Never includes password_hash.
function toPublicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function signToken(user) {
  return jwt.sign({ sub: String(user.id), email: user.email }, config.jwt.secret, {
    algorithm: JWT_ALGORITHM,
    expiresIn: config.jwt.expiresIn,
  });
}

/**
 * @returns {{ id: number, email: string }}
 * @throws {UnauthorizedError} if the token is invalid or expired
 */
function verifyToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, config.jwt.secret, { algorithms: [JWT_ALGORITHM] });
  } catch (err) {
    const message = err.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token';
    throw new UnauthorizedError(message);
  }
  const id = Number(payload.sub);
  if (!Number.isInteger(id) || id <= 0) {
    throw new UnauthorizedError('Invalid token');
  }
  return { id, email: payload.email };
}

async function signup({ name, email, password }) {
  const normalizedEmail = normalizeEmail(email);

  const existing = await userRepository.findByEmail(normalizedEmail);
  if (existing) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  let userId;
  try {
    userId = await userRepository.create({ name: name.trim(), email: normalizedEmail, passwordHash });
  } catch (err) {
    // Two signups with the same email at the same moment: the UNIQUE index catches it.
    if (err.code === 'ER_DUP_ENTRY') {
      throw new ConflictError('An account with this email already exists');
    }
    throw err;
  }

  const user = toPublicUser(await userRepository.findById(userId));
  logger.info({ event: 'auth.signup', userId: user.id }, 'User signed up');

  return { user, token: signToken(user) };
}

async function login({ email, password }) {
  const normalizedEmail = normalizeEmail(email);
  const row = await userRepository.findByEmail(normalizedEmail);

  // Always run bcrypt, even for unknown emails (see DUMMY_HASH).
  const passwordMatches = await bcrypt.compare(password, row ? row.password_hash : DUMMY_HASH);

  if (!row || !passwordMatches) {
    logger.warn(
      { event: 'auth.login_failed', email: normalizedEmail, reason: row ? 'wrong_password' : 'unknown_email' },
      'Login failed'
    );
    throw new UnauthorizedError(INVALID_CREDENTIALS);
  }

  const user = toPublicUser(row);
  logger.info({ event: 'auth.login', userId: user.id }, 'User logged in');

  return { user, token: signToken(user) };
}

function logout(authUser) {
  // JWT is stateless: the client deletes its token. We only record the activity.
  logger.info({ event: 'auth.logout', userId: authUser.id }, 'User logged out');
}

async function getProfile(userId) {
  const row = await userRepository.findById(userId);
  if (!row) {
    // Valid token but the account no longer exists.
    throw new UnauthorizedError('User no longer exists');
  }
  return toPublicUser(row);
}

module.exports = {
  signup,
  login,
  logout,
  getProfile,
  signToken,
  verifyToken,
  normalizeEmail,
  toPublicUser,
};
