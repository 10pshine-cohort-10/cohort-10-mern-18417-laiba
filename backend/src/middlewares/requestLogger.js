const { randomUUID } = require('node:crypto');
const pinoHttp = require('pino-http');
const logger = require('../config/logger');

// Accept a client-sent X-Request-Id only if it looks safe; otherwise make a new one.
const SAFE_REQUEST_ID = /^[\w-]{1,64}$/;

const requestLogger = pinoHttp({
  logger,
  genReqId(req, res) {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && SAFE_REQUEST_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  customLogLevel(req, res, err) {
    if (err || res.statusCode >= 500) {
      return 'error';
    }
    if (res.statusCode >= 400) {
      return 'warn';
    }
    return 'info';
  },
  customSuccessMessage(req, res, responseTime) {
    return `${req.method} ${req.originalUrl || req.url} ${res.statusCode} - ${Math.round(responseTime)}ms`;
  },
  customErrorMessage(req, res) {
    return `${req.method} ${req.originalUrl || req.url} ${res.statusCode} failed`;
  },
});

module.exports = requestLogger;
