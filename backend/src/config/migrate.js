const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const { env } = require('./env');
const { getPool } = require('./db');

async function ensureDatabaseExists() {
  const url = new URL(env.databaseUrl);
  const dbName = url.pathname.replace(/^\//, '');
  if (!dbName || !/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Invalid database name in DATABASE_URL: ${dbName}`);
  }
  url.pathname = '/postgres';
  const adminPool = new Pool({
    connectionString: url.toString(),
    ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
  });
  try {
    const res = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (res.rows.length === 0) {
      await adminPool.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Created PostgreSQL database: ${dbName}`);
    }
  } finally {
    await adminPool.end();
  }
}

async function runMigrations() {
  await ensureDatabaseExists();
  const pool = getPool();
  const migrationsDir = path.resolve(__dirname, '../../../database/migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  for (const file of files) {
    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    console.log(`Applying migration: ${file}`);
    await pool.query(sql);
  }
  console.log('All migrations applied successfully.');
  await pool.end();
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
