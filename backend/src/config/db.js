const { Pool } = require('pg');
const { env } = require('./env');

let pool = null;

function getPool() {
  if (!pool) {
    if (!env.databaseUrl) {
      throw new Error('DATABASE_URL is not configured.');
    }
    pool = new Pool({
      connectionString: env.databaseUrl,
      max: env.dbPoolMax,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000,
      options: '-c timezone=UTC',
      ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
    });

    pool.on('error', (err) => {
      console.error('Unexpected PostgreSQL pool error:', err.message);
    });
  }
  return pool;
}

async function query(text, params = []) {
  return getPool().query(text, params);
}

async function withTransaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function checkDatabaseHealth() {
  try {
    await query('SELECT 1 AS ok');
    return { available: true };
  } catch (err) {
    return { available: false, error: err.message };
  }
}

module.exports = {
  getPool,
  query,
  withTransaction,
  checkDatabaseHealth,
  setPool: (customPool) => {
    pool = customPool;
  },
};
