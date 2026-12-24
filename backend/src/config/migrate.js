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

  // First try connecting directly to the target database; if it already exists and is accessible,
  // we do not require CREATEDB privileges or access to the maintenance "postgres" database.
  const targetProbe = new Pool({
    connectionString: env.databaseUrl,
    connectionTimeoutMillis: 5000,
    options: '-c timezone=UTC',
    ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
  });
  try {
    await targetProbe.query('SELECT 1');
    return;
  } catch (err) {
    if (err.code !== '3D000') {
      throw err;
    }
  } finally {
    await targetProbe.end().catch(() => {});
  }

  // Database does not exist yet — attempt to create it via the maintenance "postgres" database.
  const dbUser = decodeURIComponent(url.username || '');
  url.pathname = '/postgres';
  const adminPool = new Pool({
    connectionString: url.toString(),
    connectionTimeoutMillis: 5000,
    options: '-c timezone=UTC',
    ssl: env.dbSsl ? { rejectUnauthorized: false } : false,
  });
  try {
    const res = await adminPool.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (res.rows.length === 0) {
      await adminPool.query(`CREATE DATABASE "${dbName}"`);
      console.log(`Created PostgreSQL database: ${dbName}`);
    }
  } catch (err) {
    if (err.code === '42501') {
      throw new Error(
        `Database "${dbName}" does not exist and role "${dbUser || 'current_user'}" lacks CREATEDB privilege. ` +
        `Create it once as a PostgreSQL superuser:\n` +
        `  CREATE DATABASE "${dbName}" OWNER "${dbUser || 'postgres'}";\n` +
        `Then re-run: npm run db:migrate`
      );
    }
    throw err;
  } finally {
    await adminPool.end().catch(() => {});
  }
}

async function getAppliedMigrations(pool) {
  const tableCheck = await pool.query(`
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'schema_migrations'
    ) AS exists
  `);
  if (!tableCheck.rows[0]?.exists) {
    return new Set();
  }
  const res = await pool.query('SELECT version FROM schema_migrations');
  return new Set(res.rows.map((row) => row.version));
}

async function runMigrations() {
  await ensureDatabaseExists();
  const pool = getPool();
  const migrationsDir = path.resolve(__dirname, '../../../database/migrations');
  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort();

  const applied = await getAppliedMigrations(pool);
  let appliedCount = 0;

  for (const file of files) {
    const version = path.basename(file, '.sql');
    if (applied.has(version)) {
      console.log(`Skipping already-applied migration: ${file}`);
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
    console.log(`Applying migration: ${file}`);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        `INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING`,
        [version]
      );
      await client.query('COMMIT');
      appliedCount += 1;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw new Error(`Migration ${file} failed: ${err.message}`);
    } finally {
      client.release();
    }
  }

  console.log(
    appliedCount > 0
      ? `Applied ${appliedCount} migration(s) successfully.`
      : 'Database schema is already up to date (0 new migrations applied).'
  );
  await pool.end();
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err.message);
  process.exit(1);
});
