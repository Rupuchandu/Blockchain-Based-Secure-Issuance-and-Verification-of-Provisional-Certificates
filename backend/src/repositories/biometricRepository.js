const { query } = require('../config/db');

async function createEnrollmentToken({ userId, tokenHash, expiresAt }) {
  const res = await query(
    `INSERT INTO biometric_enrollment_tokens (user_id, token_hash, expires_at)
     VALUES ($1, $2, $3)
     RETURNING id, user_id, expires_at, created_at`,
    [userId, tokenHash, expiresAt]
  );
  return res.rows[0];
}

async function createEnrollmentTokensBulk(records) {
  if (!records || records.length === 0) return [];
  const userIds = records.map((r) => r.userId);
  const tokenHashes = records.map((r) => r.tokenHash);
  const expiresAts = records.map((r) => r.expiresAt);
  const res = await query(
    `INSERT INTO biometric_enrollment_tokens (user_id, token_hash, expires_at)
     SELECT * FROM UNNEST($1::uuid[], $2::varchar[], $3::timestamptz[])
     RETURNING id, user_id`,
    [userIds, tokenHashes, expiresAts]
  );
  return res.rows;
}

async function findEnrollmentToken(tokenHash) {
  const res = await query(
    `SELECT t.id, t.user_id, t.expires_at, t.used_at,
            u.full_name, u.email, u.account_status, r.role_name
     FROM biometric_enrollment_tokens t
     JOIN users u ON u.id = t.user_id
     JOIN roles r ON r.id = u.role_id
     WHERE t.token_hash = $1`,
    [tokenHash]
  );
  return res.rows[0] || null;
}

async function markEnrollmentTokenUsed(tokenId) {
  await query(
    `UPDATE biometric_enrollment_tokens
     SET used_at = NOW()
     WHERE id = $1 AND used_at IS NULL`,
    [tokenId]
  );
}

async function upsertUserBiometrics({ userId, descriptor, descriptorHash }) {
  const res = await query(
    `INSERT INTO user_biometrics (user_id, descriptor, descriptor_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (user_id) DO UPDATE SET
       descriptor = EXCLUDED.descriptor,
       descriptor_hash = EXCLUDED.descriptor_hash,
       updated_at = NOW()
     RETURNING id, user_id, enrolled_at, updated_at`,
    [userId, JSON.stringify(descriptor), descriptorHash]
  );
  return res.rows[0];
}

async function findUserBiometrics(userId) {
  const res = await query(
    `SELECT id, user_id, descriptor, descriptor_hash, enrolled_at, updated_at
     FROM user_biometrics
     WHERE user_id = $1`,
    [userId]
  );
  return res.rows[0] || null;
}

async function createBiometricLoginSession({ requestReference, userId, challengeHash, intendedRole, expiresAt }) {
  const res = await query(
    `INSERT INTO biometric_login_sessions (
       request_reference, user_id, challenge_hash, intended_role, status, expires_at
     ) VALUES ($1, $2, $3, $4, 'PENDING', $5)
     RETURNING id, request_reference, status, expires_at`,
    [requestReference, userId, challengeHash, intendedRole, expiresAt]
  );
  return res.rows[0];
}

async function findBiometricLoginSession(requestReference) {
  const res = await query(
    `SELECT bls.*, u.full_name, u.email, u.did, u.institution_id, u.account_status,
            r.role_name, i.institution_name
     FROM biometric_login_sessions bls
     JOIN users u ON u.id = bls.user_id
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     WHERE bls.request_reference = $1`,
    [requestReference]
  );
  return res.rows[0] || null;
}

async function updateBiometricLoginStatus({ requestReference, status, similarityScore = null }) {
  const res = await query(
    `UPDATE biometric_login_sessions
     SET status = $2::varchar,
         similarity_score = COALESCE($3::numeric, similarity_score),
         verified_at = CASE WHEN $2::varchar = 'VERIFIED' THEN NOW() ELSE verified_at END
     WHERE request_reference = $1 AND consumed_at IS NULL
     RETURNING *`,
    [requestReference, status, similarityScore]
  );
  return res.rows[0] || null;
}

async function consumeBiometricLoginSession(requestReference) {
  const res = await query(
    `UPDATE biometric_login_sessions
     SET consumed_at = NOW()
     WHERE request_reference = $1
       AND status = 'VERIFIED'
       AND consumed_at IS NULL
       AND expires_at > NOW()
     RETURNING *`,
    [requestReference]
  );
  return res.rows[0] || null;
}

module.exports = {
  createEnrollmentToken,
  createEnrollmentTokensBulk,
  findEnrollmentToken,
  markEnrollmentTokenUsed,
  upsertUserBiometrics,
  findUserBiometrics,
  createBiometricLoginSession,
  findBiometricLoginSession,
  updateBiometricLoginStatus,
  consumeBiometricLoginSession,
};
