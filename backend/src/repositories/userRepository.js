const { query, withTransaction } = require('../config/db');

async function findUserById(id) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.did, u.role_id, r.role_name, u.institution_id,
            i.institution_name, i.institution_code, i.issuer_did,
            u.account_status, u.created_at, u.updated_at, u.last_login_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     WHERE u.id = $1`,
    [id]
  );
  return res.rows[0] || null;
}

async function findUserByDidAndRole(did, roleName) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.did, u.role_id, r.role_name, u.institution_id,
            i.institution_name, u.account_status, u.last_login_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     WHERE u.did = $1 AND r.role_name = $2`,
    [did, roleName]
  );
  return res.rows[0] || null;
}

async function findUserByEmail(email) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.did, u.role_id, r.role_name, u.institution_id, u.account_status
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE LOWER(u.email) = LOWER($1)`,
    [email]
  );
  return res.rows[0] || null;
}

async function listUsers({ search = '', role = '', status = '', page = 1, limit = 10 }) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (search) {
    conditions.push(`(u.full_name ILIKE $${idx} OR u.email ILIKE $${idx} OR COALESCE(u.did, '') ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx += 1;
  }
  if (role) {
    conditions.push(`r.role_name = $${idx}`);
    params.push(role);
    idx += 1;
  }
  if (status) {
    conditions.push(`u.account_status = $${idx}`);
    params.push(status);
    idx += 1;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const countRes = await query(
    `SELECT COUNT(*)::int AS total
     FROM users u
     JOIN roles r ON r.id = u.role_id
     ${whereClause}`,
    params
  );

  const listParams = [...params, limit, offset];
  const rowsRes = await query(
    `SELECT u.id, u.full_name, u.email, u.did, r.role_name, u.institution_id,
            i.institution_name, u.account_status, u.created_at, u.updated_at, u.last_login_at,
            sp.roll_number, sp.registration_number, sp.degree, sp.branch, sp.academic_year, sp.graduation_year, sp.cgpa
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     ${whereClause}
     ORDER BY u.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    listParams
  );

  return {
    items: rowsRes.rows,
    total: countRes.rows[0]?.total || 0,
    page,
    limit,
  };
}

async function listHolders(institutionId) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.did, u.account_status,
            sp.roll_number, sp.registration_number, sp.degree, sp.branch, sp.academic_year, sp.graduation_year, sp.cgpa
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     WHERE r.role_name = 'HOLDER' AND u.account_status = 'ACTIVE'
       AND ($1::uuid IS NULL OR u.institution_id = $1)
     ORDER BY u.full_name ASC`,
    [institutionId || null]
  );
  return res.rows;
}

async function createUser({ fullName, email, did, roleName, institutionId, accountStatus = 'ACTIVE', studentProfile = null }) {
  return withTransaction(async (client) => {
    const roleRes = await client.query(`SELECT id FROM roles WHERE role_name = $1`, [roleName]);
    if (roleRes.rows.length === 0) {
      throw new Error(`Invalid role: ${roleName}`);
    }
    const roleId = roleRes.rows[0].id;

    const userRes = await client.query(
      `INSERT INTO users (full_name, email, did, role_id, institution_id, account_status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [fullName, email, did || null, roleId, institutionId || null, accountStatus]
    );
    const userId = userRes.rows[0].id;

    if (roleName === 'HOLDER' && studentProfile && institutionId) {
      await client.query(
        `INSERT INTO student_profiles (
          user_id, institution_id, roll_number, registration_number,
          degree, branch, academic_year, graduation_year, cgpa
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          userId,
          institutionId,
          studentProfile.rollNumber,
          studentProfile.registrationNumber,
          studentProfile.degree,
          studentProfile.branch,
          studentProfile.academicYear,
          studentProfile.graduationYear,
          studentProfile.cgpa,
        ]
      );
    }

    const fullUser = await client.query(
      `SELECT u.id, u.full_name, u.email, u.did, r.role_name, u.institution_id, u.account_status, u.created_at
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE u.id = $1`,
      [userId]
    );
    return fullUser.rows[0];
  });
}

async function updateUser(id, { fullName, email, did, institutionId }) {
  const res = await query(
    `UPDATE users
     SET full_name = COALESCE($2, full_name),
         email = COALESCE($3, email),
         did = COALESCE($4, did),
         institution_id = COALESCE($5, institution_id),
         updated_at = (NOW() AT TIME ZONE 'UTC')
     WHERE id = $1
     RETURNING id`,
    [id, fullName || null, email || null, did || null, institutionId || null]
  );
  if (res.rows.length === 0) return null;
  return findUserById(id);
}

async function updateUserRole(id, roleName) {
  const roleRes = await query(`SELECT id FROM roles WHERE role_name = $1`, [roleName]);
  if (roleRes.rows.length === 0) return null;

  const res = await query(
    `UPDATE users
     SET role_id = $2, updated_at = (NOW() AT TIME ZONE 'UTC')
     WHERE id = $1
     RETURNING id`,
    [id, roleRes.rows[0].id]
  );
  if (res.rows.length === 0) return null;
  return findUserById(id);
}

async function updateUserStatus(id, accountStatus) {
  const res = await query(
    `UPDATE users
     SET account_status = $2, updated_at = (NOW() AT TIME ZONE 'UTC')
     WHERE id = $1
     RETURNING id`,
    [id, accountStatus]
  );
  if (res.rows.length === 0) return null;
  return findUserById(id);
}

async function touchLastLogin(id) {
  await query(
    `UPDATE users SET last_login_at = (NOW() AT TIME ZONE 'UTC'), updated_at = (NOW() AT TIME ZONE 'UTC') WHERE id = $1`,
    [id]
  );
}

async function listRoles() {
  const res = await query(
    `SELECT r.id, r.role_name, r.description, r.created_at, COUNT(u.id)::int AS user_count
     FROM roles r
     LEFT JOIN users u ON u.role_id = r.id
     GROUP BY r.id
     ORDER BY r.role_name ASC`
  );
  return res.rows;
}

async function getPrimaryInstitution() {
  const res = await query(`SELECT * FROM institutions ORDER BY created_at ASC LIMIT 1`);
  return res.rows[0] || null;
}

async function getInstitutionById(id) {
  const res = await query(`SELECT * FROM institutions WHERE id = $1`, [id]);
  return res.rows[0] || null;
}

async function updateInstitution(id, { institutionName, address, logoReference, issuerDid, status }) {
  const res = await query(
    `UPDATE institutions
     SET institution_name = COALESCE($2, institution_name),
         address = COALESCE($3, address),
         logo_reference = COALESCE($4, logo_reference),
         issuer_did = COALESCE($5, issuer_did),
         status = COALESCE($6, status),
         updated_at = (NOW() AT TIME ZONE 'UTC')
     WHERE id = $1
     RETURNING *`,
    [id, institutionName || null, address ?? null, logoReference ?? null, issuerDid ?? null, status || null]
  );
  return res.rows[0] || null;
}

module.exports = {
  findUserById,
  findUserByDidAndRole,
  findUserByEmail,
  listUsers,
  listHolders,
  createUser,
  updateUser,
  updateUserRole,
  updateUserStatus,
  touchLastLogin,
  listRoles,
  getPrimaryInstitution,
  getInstitutionById,
  updateInstitution,
};
