const pino = require('pino');
const config = require('./env');

const isDevelopment = config.nodeEnv === 'development';
const isTest = config.nodeEnv === 'test';

// Anything matching these paths is replaced with "[REDACTED]" before it is written.
// "*.x" means "x one level deep" (e.g. { user: { password } }).
const REDACT_PATHS = [
  'password',
  '*.password',
  'password_hash',
  '*.password_hash',
  'passwordHash',
  '*.passwordHash',
  'token',
  '*.token',
  'accessToken',
  '*.accessToken',
  'req.body.password',
  'req.body.token',
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
];

const logger = pino({
  level: isTest ? 'silent' : config.logLevel,
  redact: { paths: REDACT_PATHS, censor: '[REDACTED]' },
  // Pretty, colored output only while developing; plain JSON everywhere else.
  transport: isDevelopment
    ? {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'SYS:HH:MM:ss', ignore: 'pid,hostname' },
      }
    : undefined,
});

module.exports = logger;
