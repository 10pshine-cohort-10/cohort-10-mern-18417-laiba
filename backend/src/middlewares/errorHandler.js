const { AppError } = require('../utils/AppError');
const logger = require('../config/logger');

/**
 * Decide what status code and message the client is allowed to see.
 * Anything we don't recognise becomes a generic 500, so stack traces,
 * SQL errors and other internals never reach the client.
 */
function toClientError(err) {
  if (err instanceof AppError && err.isOperational) {
    return { statusCode: err.statusCode, message: err.message };
  }
  // Errors from express.json()
  if (err.type === 'entity.parse.failed') {
    return { statusCode: 400, message: 'Invalid JSON in request body' };
  }
  if (err.type === 'entity.too.large') {
    return { statusCode: 413, message: 'Request body is too large' };
  }
  // Other client errors from Express/body-parser that are marked safe to expose
  if (err.expose === true && err.status >= 400 && err.status < 500) {
    return { statusCode: err.status, message: err.message };
  }
  return { statusCode: 500, message: 'Internal server error' };
}

// Express recognises an error handler by its 4 arguments, so keep "next".
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const { statusCode, message } = toClientError(err);
  const log = req.log || logger;

  if (statusCode >= 500) {
    log.error({ err, statusCode }, 'Unhandled error');
  } else {
    // Log the mapped, client-safe message: a raw err.message could contain
    // request data such as credentials.
    log.warn({ statusCode, errorMessage: message }, 'Request error');
  }

  if (statusCode === 401) {
    // Tells the client which authentication scheme to use (RFC 7235 / RFC 6750).
    res.set('WWW-Authenticate', 'Bearer realm="notes-api"');
  }

  return res.status(statusCode).json({
    error: { message, requestId: req.id },
  });
}

module.exports = errorHandler;
