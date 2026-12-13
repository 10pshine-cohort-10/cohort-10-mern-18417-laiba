/* Quick database connection check: npm run db:check */

async function main() {
  let pool;
  try {
    // Required inside try so a missing .env value is reported nicely too.
    pool = require('../src/config/db');
    const config = require('../src/config/env');

    await pool.query('SELECT 1');
    console.log(
      `OK: connected to MySQL at ${config.db.host}:${config.db.port} as "${config.db.user}", database "${config.db.database}".`
    );

    const [rows] = await pool.query('SHOW TABLES');
    const tables = rows.map((row) => Object.values(row)[0]);

    if (tables.length === 0) {
      console.log('WARNING: no tables found. Did you run database/schema.sql?');
    } else {
      console.log(`Tables: ${tables.join(', ')}`);
    }
  } catch (err) {
    console.error(`ERROR: database check failed: ${err.message}`);
    if (err.code) {
      console.error(`Code: ${err.code}`);
    }
    process.exitCode = 1;
  } finally {
    if (pool) {
      try {
        await pool.end();
      } catch (endErr) {
        console.error(`ERROR: could not close the database pool: ${endErr.message}`);
        process.exitCode = 1;
      }
    }
  }
}

// main() reports its own errors; this catch is a safety net for anything unexpected.
main().catch((err) => {
  console.error(`ERROR: ${err.message}`);
  process.exitCode = 1;
});
