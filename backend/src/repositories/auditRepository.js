const { query } = require('../config/db');

async function logEvent({ userId = null, action, resourceType, resourceId = null, result = 'SUCCESS', metadata = {} }) {
  const res = await query(
    `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, result, metadata)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, created_at`,
    [userId, action, resourceType, resourceId ? String(resourceId) : null, result, JSON.stringify(metadata)]
  );
  return res.rows[0];
}

async function listAuditLogs({ search = '', result = '', page = 1, limit = 20 }) {
  const conditions = [
    `NOT EXISTS (SELECT 1 FROM hidden_log_records hlr WHERE hlr.log_type = 'AUDIT_LOG' AND hlr.record_id = a.id)`,
  ];
  const params = [];
  let idx = 1;

  if (search) {
    conditions.push(`(a.action ILIKE $${idx} OR a.resource_type ILIKE $${idx} OR COALESCE(u.email, '') ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx += 1;
  }
  if (result) {
    conditions.push(`a.result = $${idx}`);
    params.push(result);
    idx += 1;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.user_id
     ${whereClause}`,
    params
  );

  const rowsRes = await query(
    `SELECT a.id, a.user_id, u.full_name, u.email, r.role_name, a.action, a.resource_type, a.resource_id,
            a.result, a.metadata, a.created_at
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.user_id
     LEFT JOIN roles r ON r.id = u.role_id
     ${whereClause}
     ORDER BY a.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...params, limit, offset]
  );

  return {
    items: rowsRes.rows,
    total: countRes.rows[0]?.total || 0,
    page,
    limit,
  };
}

<<<<<<< HEAD
async function hideAuditLog(id, userId) {
  const existsRes = await query(`SELECT id FROM audit_logs WHERE id = $1`, [id]);
  if (existsRes.rows.length === 0) return null;
  await query(
    `INSERT INTO hidden_log_records (log_type, record_id, hidden_by)
     VALUES ('AUDIT_LOG', $1, $2)
     ON CONFLICT (log_type, record_id) DO NOTHING`,
    [id, userId || null]
  );
  return { id };
=======
async function deleteAllAuditLogs() {
  const res = await query(`DELETE FROM audit_logs`);
  return { deletedCount: res.rowCount || 0 };
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
}

module.exports = {
  logEvent,
  listAuditLogs,
<<<<<<< HEAD
  hideAuditLog,
=======
  deleteAllAuditLogs,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
};
