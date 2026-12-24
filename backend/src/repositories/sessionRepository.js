const { query, withTransaction } = require('../config/db');

async function createAuthChallenge({ challengeHash, requestReference, intendedRole, expiresAt }) {
  const res = await query(
    `INSERT INTO authentication_challenges (challenge_hash, request_reference, intended_role, expires_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id, request_reference, intended_role, expires_at, created_at`,
    [challengeHash, requestReference, intendedRole, expiresAt]
  );
  return res.rows[0];
}

/**
 * Atomically marks a single-use challenge as used, preventing replay attacks.
 */
async function consumeAuthChallenge(challengeHash, intendedRole) {
  const res = await query(
    `UPDATE authentication_challenges
     SET used_at = NOW()
     WHERE challenge_hash = $1
       AND intended_role = $2
       AND qr_status IS NULL
       AND used_at IS NULL
       AND expires_at > NOW()
     RETURNING id, request_reference, intended_role, expires_at, used_at`,
    [challengeHash, intendedRole]
  );
  return res.rows[0] || null;
}

async function createSession({ sessionTokenHash, userId, csrfTokenHash, expiresAt }) {
  const res = await query(
    `INSERT INTO sessions (session_token_hash, user_id, csrf_token_hash, expires_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, expires_at, created_at`,
    [sessionTokenHash, userId, csrfTokenHash, expiresAt]
  );
  return res.rows[0];
}

async function findActiveSessionByTokenHash(sessionTokenHash) {
  const res = await query(
    `SELECT s.id AS session_id, s.user_id, s.csrf_token_hash, s.expires_at,
            u.full_name, u.email, u.did, u.role_id, r.role_name, u.institution_id, u.account_status
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     JOIN roles r ON r.id = u.role_id
     WHERE s.session_token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > NOW()`,
    [sessionTokenHash]
  );
  return res.rows[0] || null;
}

async function rotateCsrfToken(sessionId, csrfTokenHash) {
  await query(
    `UPDATE sessions SET csrf_token_hash = $2, last_activity_at = NOW() WHERE id = $1`,
    [sessionId, csrfTokenHash]
  );
}

async function touchSessionActivity(sessionId) {
  await query(`UPDATE sessions SET last_activity_at = NOW() WHERE id = $1`, [sessionId]);
}

async function revokeSessionByTokenHash(sessionTokenHash) {
  await query(
    `UPDATE sessions SET revoked_at = NOW() WHERE session_token_hash = $1 AND revoked_at IS NULL`,
    [sessionTokenHash]
  );
}

async function revokeAllUserSessions(userId) {
  await query(
    `UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

module.exports = {
  createAuthChallenge,
  consumeAuthChallenge,
  createSession,
  findActiveSessionByTokenHash,
  rotateCsrfToken,
  touchSessionActivity,
  revokeSessionByTokenHash,
  revokeAllUserSessions,
};
