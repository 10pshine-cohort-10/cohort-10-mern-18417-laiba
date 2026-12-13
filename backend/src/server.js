const config = require('./config/env');
const logger = require('./config/logger');
const pool = require('./config/db');
const app = require('./app');

const server = app.listen(config.port, () => {
  logger.info(`Server running on http://localhost:${config.port} (${config.nodeEnv})`);
});

// e.g. port already in use
server.on('error', (err) => {
  logger.fatal({ err }, 'Server failed to start');
  process.exit(1);
});

let shuttingDown = false;

function shutdown(signal) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  logger.info(`${signal} received, shutting down...`);

  // If something hangs, don't wait forever.
  setTimeout(() => {
    logger.error('Shutdown took too long, forcing exit');
    process.exit(1);
  }, 10000).unref();

  // Stop accepting new requests, finish the open ones, then close the DB pool.
  server.close(async (serverErr) => {
    if (serverErr) {
      logger.error({ err: serverErr }, 'Error while closing HTTP server');
    }
    try {
      await pool.end();
      logger.info('Database pool closed. Bye!');
    } catch (dbErr) {
      logger.error({ err: dbErr }, 'Error while closing database pool');
      process.exitCode = 1;
    }
    if (serverErr) {
      process.exitCode = 1;
    }
  });
}

process.on('SIGINT', () => shutdown('SIGINT')); // Ctrl+C
process.on('SIGTERM', () => shutdown('SIGTERM'));
