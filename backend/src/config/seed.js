const fs = require('fs');
const path = require('path');
const { env } = require('./env');
const { getPool } = require('./db');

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
  const adminDid = process.env.BOOTSTRAP_ADMIN_DID;
  const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL;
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

    if (adminEmail && adminDid) {
      const roleRes = await pool.query(`SELECT id FROM roles WHERE role_name = 'ADMIN'`);
      if (roleRes.rows.length > 0) {
        await pool.query(
          `INSERT INTO users (full_name, email, did, role_id, institution_id, account_status)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
           ON CONFLICT (email) DO NOTHING`,
          [adminName, adminEmail, adminDid, roleRes.rows[0].id, instRes.rows[0].id]
        );
        console.log(`Bootstrapped initial ADMIN account: ${adminEmail}`);
      }
    }
  }

  if (includeDev) {
    const devSeed = fs.readFileSync(path.join(seedsDir, '002_dev_data.sql'), 'utf8');
    await pool.query(devSeed);
    console.log('Development-only sample seed data applied.');
  }

  await pool.end();
}

runSeeds().catch((err) => {
  console.error('Seeding failed:', err.message);
  process.exit(1);
});
