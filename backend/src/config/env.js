const path = require('node:path');
const dotenv = require('dotenv');

// Load backend/.env (works no matter which folder the process starts from).
// Variables already set in the real environment are not overwritten.
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const REQUIRED_VARS = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME', 'JWT_SECRET'];

const missing = REQUIRED_VARS.filter((name) => !process.env[name] || process.env[name].trim() === '');

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variable(s): ${missing.join(', ')}. ` +
      'Fill them in backend/.env (see backend/.env.example).'
  );
}

function toPort(name, fallback) {
  const raw = process.env[name] ?? String(fallback);
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0 || value > 65535) {
    throw new Error(`Environment variable ${name} must be a valid port number, got "${raw}".`);
  }
  return value;
}

const config = {
  port: toPort('PORT', 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  db: {
    host: process.env.DB_HOST,
    port: toPort('DB_PORT', 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  },
  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  logLevel: process.env.LOG_LEVEL || 'info',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
};

module.exports = config;
