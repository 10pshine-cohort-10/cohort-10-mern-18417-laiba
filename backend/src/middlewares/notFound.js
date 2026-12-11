const { NotFoundError } = require('../utils/AppError');

// Runs only when no route matched the request.
function notFound(req, res, next) {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`));
}

module.exports = notFound;
