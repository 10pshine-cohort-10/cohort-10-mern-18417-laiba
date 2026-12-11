const authService = require('../services/authService');
const { UnauthorizedError } = require('../utils/AppError');

// The scheme name is case-insensitive (RFC 7235), e.g. "bearer" or "BEARER".
// Only the scheme is matched case-insensitively; the token keeps its exact case.
const BEARER_PATTERN = /^bearer (.*)$/i;

/**
 * Protects a route. Expects "Authorization: Bearer <token>".
 * On success sets req.user = { id, email }.
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  const match = typeof header === 'string' ? BEARER_PATTERN.exec(header) : null;

  if (!match) {
    throw new UnauthorizedError('Authentication required');
  }

  const token = match[1].trim();
  if (!token) {
    throw new UnauthorizedError('Authentication required');
  }

  req.user = authService.verifyToken(token); // throws 401 if invalid/expired
  next();
}

module.exports = { requireAuth };
