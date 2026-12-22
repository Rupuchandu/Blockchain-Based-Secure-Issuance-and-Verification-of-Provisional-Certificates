/**
 * Live PostgreSQL End-to-End Smoke Verification Script.
 * Run against a migrated and dev-seeded PostgreSQL database:
 *   node backend/tests/livePostgresSmoke.js
 */
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/config/db');

async function loginAs(role, email) {
  const ch = await request(app).post('/api/v1/auth/challenge').send({ intendedRole: role });
  assert.equal(ch.status, 200, `Challenge failed for ${role}: ${JSON.stringify(ch.body)}`);
  const { challenge, requestReference } = ch.body.data;

  const sign = await request(app).post('/api/v1/auth/dev-wallet-sign').send({
    email,
    intendedRole: role,
    challenge,
    requestReference,
  });
  assert.equal(sign.status, 200, `Dev sign failed for ${email}: ${JSON.stringify(sign.body)}`);

  const verify = await request(app).post('/api/v1/auth/verify-proof').send({
    challenge,
    requestReference,
    intendedRole: role,
    presentation: sign.body.data.presentation,
  });
  assert.equal(verify.status, 200, `Verify proof failed for ${email}: ${JSON.stringify(verify.body)}`);

  return {
    cookie: verify.headers['set-cookie'],
    csrf: verify.body.data.csrfToken,
    user: verify.body.data.user,
  };
}

async function main() {
  // 1. Readiness check against live PostgreSQL
  const ready = await request(app).get('/api/v1/health/readiness');
  assert.equal(ready.status, 200);
  assert.equal(ready.body.data.database.available, true);
  console.log('1. Live PostgreSQL readiness check passed.');

  // 2. Logins across all 4 roles (Admin via email/password; others via email check + DID proof)
  const adminLogin = await request(app)
    .post('/api/v1/auth/admin-login')
    .send({ email: 'admin@nit.edu', password: process.env.BOOTSTRAP_ADMIN_PASSWORD || 'Admin@123' });
  assert.equal(adminLogin.status, 200, `Admin login failed: ${JSON.stringify(adminLogin.body)}`);
  const admin = {
    cookie: adminLogin.headers['set-cookie'],
    csrf: adminLogin.body.data.csrfToken,
    user: adminLogin.body.data.user,
  };
  const issuer = await loginAs('ISSUER', 'issuer@nit.edu');
  const holder = await loginAs('HOLDER', 'aarav.patel@nit.edu');
  const verifier = await loginAs('VERIFIER', 'verifier@techcorp.example');
  console.log('2. All 4 role logins succeeded against PostgreSQL.');

  // 3. Admin dashboard & users
  const adminDash = await request(app).get('/api/v1/dashboard/admin?range=30').set('Cookie', admin.cookie);
  assert.equal(adminDash.status, 200);
  assert.ok(adminDash.body.data.stats.total_users >= 4);

  // 4. Issuer gets templates and holders, issues a real certificate in PostgreSQL
  const tplRes = await request(app).get('/api/v1/templates?status=ACTIVE').set('Cookie', issuer.cookie);
  assert.equal(tplRes.status, 200);
  assert.ok(tplRes.body.data.items.length >= 1);
  const templateId = tplRes.body.data.items[0].id;

  const issueRes = await request(app)
    .post('/api/v1/credentials/issue')
    .set('Cookie', issuer.cookie)
    .set('X-CSRF-Token', issuer.csrf)
    .send({
      templateId,
      holderId: holder.user.id,
      studentName: 'Aarav Patel',
      rollNumber: '2022CS1042',
      registrationNumber: 'REG-2022-88410',
      degree: 'Bachelor of Technology',
      branch: 'Computer Science & Engineering',
      academicYear: '2022-2026',
      graduationYear: 2026,
      cgpa: 9.18,
    });
  assert.equal(issueRes.status, 201, `Issue failed: ${JSON.stringify(issueRes.body)}`);
  const cred = issueRes.body.data.credential;
  console.log(`3. Issued certificate ${cred.credential_identifier} persisted in PostgreSQL.`);

  // 5. Holder downloads PDF & generates share token
  const pdfRes = await request(app)
    .get(`/api/v1/credentials/${cred.id}/download`)
    .set('Cookie', holder.cookie);
  assert.equal(pdfRes.status, 200);
  assert.ok(pdfRes.headers['content-type'].includes('application/pdf'));

  const shareRes = await request(app)
    .post(`/api/v1/holder/credentials/${cred.id}/share`)
    .set('Cookie', holder.cookie)
    .set('X-CSRF-Token', holder.csrf)
    .send({ sharingMethod: 'DEEP_LINK', expiresInMinutes: 60 });
  assert.equal(shareRes.status, 201);
  const shareToken = shareRes.body.data.shareToken;
  console.log('4. Holder PDF download & deep link share creation passed.');

  // 6. Verifier verifies deep link -> VALID
  const verifyValid = await request(app)
    .post('/api/v1/verification/link')
    .set('Cookie', verifier.cookie)
    .set('X-CSRF-Token', verifier.csrf)
    .send({ token: shareToken });
  assert.equal(verifyValid.status, 200);
  assert.equal(verifyValid.body.data.verificationStatus, 'VALID');
  console.log('5. Verifier deep link verification returned VALID.');

  // 7. Verify immutability trigger on audit_logs
  let triggerBlocked = false;
  try {
    await db.query('DELETE FROM audit_logs');
  } catch (err) {
    triggerBlocked = err.message.includes('immutable');
  }
  assert.equal(triggerBlocked, true, 'audit_logs immutability trigger did not block DELETE!');
  console.log('6. PostgreSQL append-only trigger verified on audit_logs.');

  await db.getPool().end();
  console.log('ALL LIVE POSTGRESQL E2E CHECKS PASSED!');
}

main().catch(async (err) => {
  console.error('LIVE POSTGRESQL E2E FAILED:', err);
  try {
    await db.getPool().end();
  } catch {}
  process.exit(1);
});
