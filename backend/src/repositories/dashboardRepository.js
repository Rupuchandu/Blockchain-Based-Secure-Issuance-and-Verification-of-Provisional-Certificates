const { query } = require('../config/db');

async function getAdminDashboardData(rangeDays = 30) {
  const days = [7, 30, 90].includes(Number(rangeDays)) ? Number(rangeDays) : 30;

  const [statsRes, usersByRoleRes, activityRes, issuanceRes, failureDistRes, recentCertsRes, recentActivitiesRes] = await Promise.all([
    query(`
      SELECT
<<<<<<< HEAD
        (SELECT COUNT(*)::int FROM credentials WHERE deleted_at IS NULL) AS total_certificates,
        (SELECT COUNT(*)::int FROM verification_logs WHERE verification_status = 'VALID' AND admin_deleted_at IS NULL) AS verified_certificates,
        (SELECT COUNT(*)::int FROM failed_verification_logs fvl WHERE NOT EXISTS (SELECT 1 FROM hidden_log_records hlr WHERE hlr.log_type = 'FAILED_VERIFICATION_LOG' AND hlr.record_id = fvl.id)) AS failed_verifications,
        (SELECT COUNT(*)::int FROM users WHERE archived_at IS NULL) AS total_users
=======
        (SELECT COUNT(*)::int FROM credentials) AS total_certificates,
        (SELECT COUNT(*)::int FROM credentials WHERE credential_status IN ('ISSUED', 'DELIVERED')) AS issued_certificates,
        (SELECT COUNT(*)::int FROM verification_logs WHERE verification_status = 'VALID') AS verified_certificates,
        (SELECT COUNT(*)::int FROM failed_verification_logs) AS failed_verifications,
        (SELECT COUNT(*)::int FROM users) AS total_users,
        (SELECT COUNT(*)::int FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_name = 'ISSUER') AS total_issuers,
        (SELECT COUNT(*)::int FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_name = 'HOLDER') AS total_holders,
        (SELECT COUNT(*)::int FROM institutions) AS total_institutions,
        (SELECT COUNT(*)::int FROM certificate_templates) AS total_templates
    `),
    query(`
      SELECT r.role_name, COUNT(u.id)::int AS count
      FROM roles r
      LEFT JOIN users u ON u.role_id = r.id
      GROUP BY r.role_name
      ORDER BY r.role_name ASC
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
    `),
    query(
      `SELECT TO_CHAR(d::date, 'YYYY-MM-DD') AS day,
              COUNT(vl.id) FILTER (WHERE vl.verification_status = 'VALID')::int AS valid_count,
              COUNT(vl.id) FILTER (WHERE vl.verification_status <> 'VALID')::int AS failed_count
       FROM generate_series(
         NOW()::date - ($1::int - 1) * INTERVAL '1 day',
         NOW()::date,
         INTERVAL '1 day'
       ) AS d
       LEFT JOIN verification_logs vl
         ON vl.verified_at::date = d::date
       GROUP BY d::date
       ORDER BY d::date ASC`,
      [days]
    ),
    query(
      `SELECT TO_CHAR(d::date, 'YYYY-MM-DD') AS day,
              COUNT(c.id)::int AS issued_count
       FROM generate_series(
         NOW()::date - ($1::int - 1) * INTERVAL '1 day',
         NOW()::date,
         INTERVAL '1 day'
       ) AS d
       LEFT JOIN credentials c
         ON c.created_at::date = d::date
       GROUP BY d::date
       ORDER BY d::date ASC`,
      [days]
    ),
    query(
      `SELECT failure_category, COUNT(*)::int AS count
       FROM failed_verification_logs
       WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
       GROUP BY failure_category
       ORDER BY count DESC`,
      [days]
    ),
    query(
      `SELECT c.id, c.credential_identifier, c.issued_at, c.credential_status, c.delivery_status,
              c.credential_claims->>'studentName' AS student_name,
              c.credential_claims->>'degree' AS degree,
              c.credential_claims->>'branch' AS branch,
              u_issuer.full_name AS issuer_name
       FROM credentials c
       JOIN users u_issuer ON u_issuer.id = c.issuer_id
       WHERE c.deleted_at IS NULL
       ORDER BY c.created_at DESC
       LIMIT 8`
    ),
    query(
      `SELECT a.id, a.action, a.resource_type, a.resource_id, a.result, a.created_at,
              u.full_name AS actor_name, u.email AS actor_email
       FROM audit_logs a
       LEFT JOIN users u ON u.id = a.user_id
       ORDER BY a.created_at DESC
       LIMIT 10`
    ),
  ]);

  return {
    stats: statsRes.rows[0],
    usersByRole: usersByRoleRes.rows,
    rangeDays: days,
    verificationActivity: activityRes.rows,
    issuanceTrend: issuanceRes.rows,
    failureDistribution: failureDistRes.rows,
    recentCertificates: recentCertsRes.rows,
    recentActivities: recentActivitiesRes.rows,
  };
}

async function getIssuerDashboardData(issuerId) {
  const [statsRes, templatesRes, recentIssuedRes, trendRes] = await Promise.all([
    query(
      `SELECT
        COUNT(*)::int AS total_issued,
        COUNT(*) FILTER (WHERE credential_status IN ('ISSUED', 'DELIVERED'))::int AS active_credentials,
        COUNT(*) FILTER (WHERE credential_status = 'ISSUANCE_PENDING')::int AS pending_issuance,
        COUNT(*) FILTER (WHERE delivery_status = 'PENDING')::int AS pending_delivery,
        COUNT(*) FILTER (WHERE delivery_status = 'DELIVERED')::int AS delivered_credentials,
        COUNT(*) FILTER (WHERE delivery_status = 'FAILED')::int AS failed_deliveries,
        COUNT(*) FILTER (WHERE credential_status IN ('EXPIRED', 'REVOKED'))::int AS expired_or_revoked,
        (SELECT COUNT(*)::int FROM certificate_templates WHERE created_by = $1) AS total_templates
       FROM credentials
       WHERE issuer_id = $1 AND deleted_at IS NULL`,
      [issuerId]
    ),
    query(
      `SELECT id, template_name, description, template_configuration, version, status, updated_at
       FROM certificate_templates
       WHERE created_by = $1 AND status <> 'ARCHIVED' AND deleted_at IS NULL
       ORDER BY updated_at DESC
       LIMIT 5`,
      [issuerId]
    ),
    query(
      `SELECT c.id, c.credential_identifier, c.issued_at, c.expires_at, c.credential_status, c.delivery_status,
              c.credential_claims->>'studentName' AS student_name,
              c.credential_claims->>'rollNumber' AS roll_number,
              c.credential_claims->>'degree' AS degree,
              ct.template_name
       FROM credentials c
       JOIN certificate_templates ct ON ct.id = c.template_id
       WHERE c.issuer_id = $1 AND c.deleted_at IS NULL
       ORDER BY c.created_at DESC
       LIMIT 8`,
      [issuerId]
    ),
    query(
      `SELECT TO_CHAR(d::date, 'YYYY-MM-DD') AS day,
              COUNT(c.id)::int AS issued_count
       FROM generate_series(
         NOW()::date - INTERVAL '13 days',
         NOW()::date,
         INTERVAL '1 day'
       ) AS d
       LEFT JOIN credentials c
         ON c.created_at::date = d::date AND c.issuer_id = $1
       GROUP BY d::date
       ORDER BY d::date ASC`,
      [issuerId]
    ),
  ]);

  return {
    stats: statsRes.rows[0],
    recentTemplates: templatesRes.rows,
    recentCertificates: recentIssuedRes.rows,
    issuanceTrend: trendRes.rows,
  };
}

async function getHolderDashboardData(holderId) {
  const [statsRes, certsRes, sharesRes] = await Promise.all([
    query(
      `SELECT
<<<<<<< HEAD
        (SELECT COUNT(*)::int FROM credentials WHERE holder_id = $1 AND deleted_at IS NULL AND holder_deleted_at IS NULL) AS total_certificates,
        (SELECT COUNT(*)::int FROM credentials WHERE holder_id = $1 AND deleted_at IS NULL AND holder_deleted_at IS NULL AND credential_status IN ('ISSUED', 'DELIVERED') AND (expires_at IS NULL OR expires_at > (NOW() AT TIME ZONE 'UTC'))) AS active_certificates,
        (SELECT COUNT(*)::int FROM credentials WHERE holder_id = $1 AND deleted_at IS NULL AND holder_deleted_at IS NULL AND (credential_status = 'EXPIRED' OR (expires_at IS NOT NULL AND expires_at <= (NOW() AT TIME ZONE 'UTC')))) AS expired_certificates,
        (SELECT COUNT(*)::int FROM credential_shares WHERE holder_id = $1 AND is_active = TRUE AND expires_at > (NOW() AT TIME ZONE 'UTC')) AS active_sharing_links`,
=======
        (SELECT COUNT(*)::int FROM credentials WHERE holder_id = $1 AND credential_status != 'REVOKED') AS total_certificates,
        (SELECT COUNT(*)::int FROM credentials WHERE holder_id = $1 AND credential_status IN ('ISSUED', 'DELIVERED') AND (expires_at IS NULL OR expires_at > NOW())) AS active_certificates,
        (SELECT COUNT(*)::int FROM credentials WHERE holder_id = $1 AND (credential_status = 'EXPIRED' OR (expires_at IS NOT NULL AND expires_at <= NOW()))) AS expired_certificates,
        (SELECT COUNT(*)::int FROM credentials WHERE holder_id = $1 AND credential_status = 'REVOKED') AS revoked_certificates,
        (SELECT COUNT(*)::int FROM credential_shares WHERE holder_id = $1 AND is_active = TRUE AND expires_at > NOW()) AS active_sharing_links`,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
      [holderId]
    ),
    query(
      `SELECT c.id, c.credential_identifier, c.issued_at, c.expires_at, c.credential_status, c.delivery_status,
<<<<<<< HEAD
              c.ids_offer_short_url, c.ids_offer_status,
=======
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
              c.credential_claims, c.template_snapshot, i.institution_name, ct.template_name
       FROM credentials c
       JOIN institutions i ON i.id = c.institution_id
       JOIN certificate_templates ct ON ct.id = c.template_id
<<<<<<< HEAD
       WHERE c.holder_id = $1 AND c.deleted_at IS NULL AND c.holder_deleted_at IS NULL
=======
       WHERE c.holder_id = $1
         AND c.credential_status != 'REVOKED'
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
       ORDER BY c.created_at DESC`,
      [holderId]
    ),
    query(
      `SELECT cs.*, c.credential_identifier
       FROM credential_shares cs
       JOIN credentials c ON c.id = cs.credential_id
       WHERE cs.holder_id = $1
       ORDER BY cs.created_at DESC
       LIMIT 6`,
      [holderId]
    ),
  ]);

  return {
    stats: statsRes.rows[0],
    certificates: certsRes.rows,
    recentShares: sharesRes.rows,
  };
}

async function getVerifierDashboardData(verifierId) {
  const [statsRes, historyRes] = await Promise.all([
    query(
      `SELECT
        COUNT(*)::int AS total_verifications,
        COUNT(*) FILTER (WHERE verification_status = 'VALID')::int AS valid_certificates,
        COUNT(*) FILTER (WHERE verification_status LIKE 'INVALID_%')::int AS invalid_certificates,
        COUNT(*) FILTER (WHERE verification_status = 'VERIFICATION_UNAVAILABLE')::int AS unavailable_verifications
       FROM verification_logs
       WHERE verifier_id = $1 AND hidden_by_verifier_at IS NULL`,
      [verifierId]
    ),
    query(
      `SELECT vl.*, c.credential_identifier,
              c.credential_claims->>'studentName' AS student_name,
              c.credential_claims->>'degree' AS degree,
              i.institution_name
       FROM verification_logs vl
       LEFT JOIN credentials c ON c.id = vl.credential_id
       LEFT JOIN institutions i ON i.id = c.institution_id
       WHERE vl.verifier_id = $1 AND vl.hidden_by_verifier_at IS NULL
       ORDER BY vl.verified_at DESC
       LIMIT 10`,
      [verifierId]
    ),
  ]);

  return {
    stats: statsRes.rows[0],
    recentVerifications: historyRes.rows,
  };
}

module.exports = {
  getAdminDashboardData,
  getIssuerDashboardData,
  getHolderDashboardData,
  getVerifierDashboardData,
};
