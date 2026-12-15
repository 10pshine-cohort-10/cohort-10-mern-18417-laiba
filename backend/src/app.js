const express = require('express');
const cors = require('cors');

const config = require('./config/env');
const pool = require('./config/db');
const requestLogger = require('./middlewares/requestLogger');
const notFound = require('./middlewares/notFound');
const errorHandler = require('./middlewares/errorHandler');
const authRoutes = require('./routes/authRoutes');
const noteRoutes = require('./routes/noteRoutes');

const app = express();

app.disable('x-powered-by');

// 1. Log every request/response (also gives each request an id: req.id, req.log)
app.use(requestLogger);

// 2. Allow the React frontend to call the API
app.use(cors({ origin: config.clientUrl }));

// 3. Parse JSON bodies (limit leaves room for rich text HTML)
app.use(express.json({ limit: '1mb' }));

// Health check: is the API up and can it reach MySQL?
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'up' });
  } catch (err) {
    req.log.error({ err }, 'Health check failed: database unreachable');
    res.status(503).json({ status: 'error', database: 'down' });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/notes', noteRoutes);

// Must be last: unknown routes -> 404, then the global error handler
app.use(notFound);
app.use(errorHandler);

module.exports = app;
