const { query } = require('../config/db');

async function createShare({ credentialId, holderId, tokenHash, sharingMethod, expiresAt }) {
  const res = await query(
    `INSERT INTO credential_shares (credential_id, holder_id, token_hash, sharing_method, expires_at, is_active)
     VALUES ($1, $2, $3, $4, $5, TRUE)
     RETURNING *`,
    [credentialId, holderId, tokenHash, sharingMethod, expiresAt]
  );
  return res.rows[0];
}

async function findShareByTokenHash(tokenHash) {
  const res = await query(
    `SELECT cs.*, c.credential_identifier, c.credential_status
     FROM credential_shares cs
     JOIN credentials c ON c.id = cs.credential_id
     WHERE cs.token_hash = $1`,
    [tokenHash]
  );
  return res.rows[0] || null;
}

async function listSharesByHolder(holderId, credentialId = null) {
  const res = await query(
    `SELECT cs.*, c.credential_identifier, c.credential_claims->>'degree' AS degree,
            c.credential_claims->>'branch' AS branch, c.credential_status
     FROM credential_shares cs
     JOIN credentials c ON c.id = cs.credential_id
     WHERE cs.holder_id = $1
       AND ($2::uuid IS NULL OR cs.credential_id = $2)
     ORDER BY cs.created_at DESC`,
    [holderId, credentialId]
  );
  return res.rows;
}

async function findShareById(id) {
  const res = await query(`SELECT * FROM credential_shares WHERE id = $1`, [id]);
  return res.rows[0] || null;
}

async function revokeShare(id, holderId) {
  const res = await query(
    `UPDATE credential_shares
     SET is_active = FALSE, revoked_at = (NOW() AT TIME ZONE 'UTC')
     WHERE id = $1 AND holder_id = $2 AND is_active = TRUE
     RETURNING *`,
    [id, holderId]
  );
  return res.rows[0] || null;
}

async function deleteShare(id, holderId) {
  const res = await query(
    `DELETE FROM credential_shares
     WHERE id = $1 AND holder_id = $2
     RETURNING id, credential_id`,
    [id, holderId]
  );
  return res.rows[0] || null;
}

module.exports = {
  createShare,
  findShareByTokenHash,
  listSharesByHolder,
  findShareById,
  revokeShare,
  deleteShare,
};
