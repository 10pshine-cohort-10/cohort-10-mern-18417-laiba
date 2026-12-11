const authService = require('../services/authService');
const { UnauthorizedError } = require('../utils/AppError');

/**
 * Protects a route. Expects "Authorization: Bearer <token>".
 * On success sets req.user = { id, email }.
 */
function requireAuth(req, res, next) {
  const header = req.headers.authorization;

  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    throw new UnauthorizedError('Authentication required');
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    throw new UnauthorizedError('Authentication required');
  }

  req.user = authService.verifyToken(token); // throws 401 if invalid/expired
  next();
}

module.exports = { requireAuth };
