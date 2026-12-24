const fs = require('fs');
const path = require('path');
const { env } = require('./env');
const { getPool } = require('./db');
const { hashPassword } = require('../utils/crypto');

async function runSeeds() {
  const pool = getPool();
  const includeDev = process.argv.includes('--dev');
  const seedsDir = path.resolve(__dirname, '../../../database/seeds');

  if (includeDev && env.nodeEnv === 'production') {
    throw new Error('Refusing to run development seed data in production.');
  }

  const rolesSeed = fs.readFileSync(path.join(seedsDir, '001_roles.sql'), 'utf8');
  await pool.query(rolesSeed);
  console.log('Baseline roles seeded.');

  // Bootstrap initial admin & institution if provided in environment
  const adminDid = process.env.BOOTSTRAP_ADMIN_DID || null;
  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD || null;
  const adminName = process.env.BOOTSTRAP_ADMIN_NAME || 'System Administrator';
  const instCode = process.env.BOOTSTRAP_INSTITUTION_CODE;
  const instName = process.env.BOOTSTRAP_INSTITUTION_NAME;
  const instAddr = process.env.BOOTSTRAP_INSTITUTION_ADDRESS || '';

  if (instCode && instName) {
    const instRes = await pool.query(
      `INSERT INTO institutions (institution_name, institution_code, address, status)
       VALUES ($1, $2, $3, 'ACTIVE')
       ON CONFLICT (institution_code) DO UPDATE SET institution_name = EXCLUDED.institution_name
       RETURNING id`,
      [instName, instCode, instAddr]
    );

    if (adminEmail) {
      const roleRes = await pool.query(`SELECT id FROM roles WHERE role_name = 'ADMIN'`);
      if (roleRes.rows.length > 0) {
        const passwordHash = adminPassword ? hashPassword(adminPassword) : null;
        await pool.query(
          `INSERT INTO users (full_name, email, password_hash, did, role_id, institution_id, account_status)
           VALUES ($1, $2, $3, $4, $5, $6, 'ACTIVE')
           ON CONFLICT (LOWER(email)) WHERE archived_at IS NULL DO NOTHING`,
          [adminName, adminEmail, passwordHash, adminDid, roleRes.rows[0].id, instRes.rows[0].id]
        );
        console.log(`Bootstrapped initial ADMIN account: ${adminEmail}`);
      }
    }
  }

  if (includeDev) {
    const devSeed = fs.readFileSync(path.join(seedsDir, '002_dev_data.sql'), 'utf8');
    await pool.query(devSeed);

    // Ensure default development ADMIN account uses admin@nit.edu / scrypt-hashed password
    const devAdminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL && process.env.BOOTSTRAP_ADMIN_EMAIL !== 'admin@institution.edu'
      ? process.env.BOOTSTRAP_ADMIN_EMAIL
      : 'admin@nit.edu';
    const devAdminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD || 'Admin@123';
    const devAdminHash = hashPassword(devAdminPassword);
    await pool.query(
      `UPDATE users u
       SET email = $1,
           password_hash = $2,
           updated_at = NOW()
       FROM roles r
       WHERE u.role_id = r.id
         AND r.role_name = 'ADMIN'
         AND (LOWER(u.email) = LOWER($1) OR LOWER(u.email) = 'admin@gmail.com')`,
      [devAdminEmail, devAdminHash]
    );
    console.log('Development-only sample seed data applied.');
  }

  await pool.end();
}

runSeeds().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});
