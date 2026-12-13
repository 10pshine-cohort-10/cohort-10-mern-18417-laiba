const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');
const { AppError } = require('../utils/AppError');

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Each call creates a separate counter, so signup and login are limited independently.
function createAuthLimiter() {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: 10, // requests per window per IP
    standardHeaders: 'draft-8', // sends RateLimit-* headers
    legacyHeaders: false,
    skip: () => config.nodeEnv === 'test',
    // Send it through our error handler so the response has our usual JSON shape.
    handler: (req, res, next) => {
      next(new AppError('Too many attempts, please try again in 15 minutes', 429));
    },
  });
}

module.exports = {
  signupLimiter: createAuthLimiter(),
  loginLimiter: createAuthLimiter(),
};
