const mysql = require('mysql2/promise');
const config = require('./env');

// One shared connection pool for the whole app.
// Repositories use pool.execute(sql, params) for parameterized queries.
const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
});

module.exports = pool;
