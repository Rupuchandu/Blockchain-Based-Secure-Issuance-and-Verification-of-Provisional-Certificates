const { query, withTransaction } = require('../config/db');
const { generateUniqueDid } = require('../utils/crypto');

async function findUserById(id) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.did, u.role_id, r.role_name, u.institution_id,
            i.institution_name, i.institution_code, i.issuer_did,
            u.account_status, u.created_at, u.updated_at, u.last_login_at,
            vp.mobile_number, vp.organization_name, vp.organization_type, vp.designation,
            vp.organization_address, vp.organization_website
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     LEFT JOIN verifier_profiles vp ON vp.user_id = u.id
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

async function findActiveUserByEmailAndRole(email, roleName) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.did, u.role_id, r.role_name, u.institution_id,
            i.institution_name, u.account_status, u.last_login_at
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     WHERE LOWER(u.email) = LOWER($1) AND r.role_name = $2`,
    [email, roleName]
  );
  return res.rows[0] || null;
}

async function findAdminByEmailWithPassword(email) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.did, u.role_id, r.role_name, u.institution_id,
            i.institution_name, u.account_status, u.password_hash
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     WHERE LOWER(u.email) = LOWER($1) AND r.role_name = 'ADMIN'`,
    [email]
  );
  return res.rows[0] || null;
}

async function findVerifierByEmailWithPassword(email) {
  const res = await query(
    `SELECT u.id, u.full_name, u.email, u.did, u.role_id, r.role_name, u.institution_id,
            i.institution_name, u.account_status, u.password_hash
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     WHERE LOWER(u.email) = LOWER($1) AND r.role_name = 'VERIFIER'`,
    [email]
  );
  return res.rows[0] || null;
}

async function createPendingVerifier({ fullName, email, passwordHash, profile }) {
  return withTransaction(async (client) => {
    const roleRes = await client.query(`SELECT id FROM roles WHERE role_name = 'VERIFIER'`);
    if (roleRes.rows.length === 0) {
      throw new Error('VERIFIER role not seeded.');
    }
    const userRes = await client.query(
      `INSERT INTO users (full_name, email, role_id, institution_id, account_status, password_hash)
       VALUES ($1, $2, $3, NULL, 'PENDING', $4)
       RETURNING id, full_name, email, account_status, created_at`,
      [fullName, email, roleRes.rows[0].id, passwordHash]
    );
    const user = userRes.rows[0];

    await client.query(
      `INSERT INTO verifier_profiles (
         user_id, mobile_number, organization_name, organization_type,
         designation, organization_address, organization_website
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        user.id,
        profile.mobileNumber || '',
        profile.organizationName,
        profile.organizationType,
        profile.designation,
        profile.organizationAddress || '',
        profile.organizationWebsite || '',
      ]
    );

    return user;
  });
}

async function listActiveAdminIds() {
  const res = await query(
    `SELECT u.id
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE r.role_name = 'ADMIN' AND u.account_status = 'ACTIVE'`
  );
  return res.rows.map((r) => r.id);
}

const USER_SORT_COLUMNS = Object.freeze({
  created_at: 'u.created_at',
  full_name: 'u.full_name',
  email: 'u.email',
  role_name: 'r.role_name',
  account_status: 'u.account_status',
  last_login_at: 'u.last_login_at',
});

async function listUsers({
  search = '',
  role = '',
  status = '',
  page = 1,
  limit = 10,
  sortBy = 'created_at',
  sortDir = 'desc',
}) {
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

  const sortColumn = USER_SORT_COLUMNS[sortBy] || USER_SORT_COLUMNS.created_at;
  const sortDirection = String(sortDir).toLowerCase() === 'asc' ? 'ASC' : 'DESC';

  const listParams = [...params, limit, offset];
  const rowsRes = await query(
    `SELECT u.id, u.full_name, u.email, u.did, r.role_name, u.institution_id,
            i.institution_name, u.account_status, u.created_at, u.updated_at, u.last_login_at,
            sp.roll_number, sp.registration_number, sp.degree, sp.branch, sp.academic_year, sp.graduation_year, sp.cgpa,
            vp.mobile_number, vp.organization_name, vp.organization_type, vp.designation,
            vp.organization_address, vp.organization_website
     FROM users u
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN institutions i ON i.id = u.institution_id
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     LEFT JOIN verifier_profiles vp ON vp.user_id = u.id
     ${whereClause}
     ORDER BY ${sortColumn} ${sortDirection}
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
            sp.roll_number, sp.registration_number, sp.degree, sp.branch, sp.academic_year,
            sp.graduation_year, sp.cgpa, sp.father_name, sp.mother_name, sp.gender,
            sp.aadhaar_masked, sp.photo_reference, sp.medium_of_instruction,
            sp.exam_month, sp.exam_year, sp.class_division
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

    const resolvedDid = did && String(did).trim() ? String(did).trim() : generateUniqueDid(roleName);

    const userRes = await client.query(
      `INSERT INTO users (full_name, email, did, role_id, institution_id, account_status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [fullName, email, resolvedDid, roleId, institutionId || null, accountStatus]
    );
    const userId = userRes.rows[0].id;

    if (roleName === 'HOLDER' && studentProfile && institutionId) {
      await client.query(
        `INSERT INTO student_profiles (
          user_id, institution_id, roll_number, registration_number,
          degree, branch, academic_year, graduation_year, cgpa,
          father_name, mother_name, gender, aadhaar_masked, photo_reference,
          medium_of_instruction, exam_month, exam_year, class_division
        ) VALUES (
          $1, $2, $3, $4,
          $5, $6, $7, $8, $9,
          $10, $11, $12, $13, $14,
          $15, $16, $17, $18
        )`,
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
          studentProfile.fatherName || '',
          studentProfile.motherName || '',
          studentProfile.gender || 'UNSPECIFIED',
          studentProfile.aadhaarMasked || '',
          studentProfile.photoReference || '',
          studentProfile.mediumOfInstruction || 'English',
          studentProfile.examMonth || '',
          studentProfile.examYear ?? null,
          studentProfile.classDivision || '',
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
  const updates = [];
  const params = [id];
  let idx = 2;

  if (fullName !== undefined) {
    updates.push(`full_name = $${idx++}`);
    params.push(fullName);
  }
  if (email !== undefined) {
    updates.push(`email = $${idx++}`);
    params.push(email);
  }
  if (did !== undefined) {
    updates.push(`did = $${idx++}`);
    params.push(did);
  }
  if (institutionId !== undefined) {
    updates.push(`institution_id = $${idx++}`);
    params.push(institutionId);
  }

  if (updates.length === 0) {
    return findUserById(id);
  }

  updates.push('updated_at = NOW()');
  const res = await query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $1 RETURNING id`,
    params
  );
  if (res.rows.length === 0) return null;
  return findUserById(id);
}

async function updateUserRole(id, roleName) {
  const roleRes = await query(`SELECT id FROM roles WHERE role_name = $1`, [roleName]);
  if (roleRes.rows.length === 0) return null;

  const res = await query(
    `UPDATE users
     SET role_id = $2, updated_at = NOW()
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
     SET account_status = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id`,
    [id, accountStatus]
  );
  if (res.rows.length === 0) return null;
  return findUserById(id);
}

async function touchLastLogin(id) {
  await query(
    `UPDATE users SET last_login_at = NOW(), updated_at = NOW() WHERE id = $1`,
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

async function listInstitutions() {
  const res = await query(`SELECT * FROM institutions ORDER BY created_at ASC`);
  return res.rows;
}

async function upsertStudentProfile(userId, institutionId, profile) {
  const res = await query(
    `INSERT INTO student_profiles (
       user_id, institution_id, roll_number, registration_number,
       degree, branch, academic_year, graduation_year, cgpa,
       father_name, mother_name, gender, aadhaar_masked, photo_reference,
       medium_of_instruction, exam_month, exam_year, class_division
     ) VALUES (
       $1, $2, $3, $4,
       $5, $6, $7, $8, $9,
       $10, $11, $12, $13, $14,
       $15, $16, $17, $18
     )
     ON CONFLICT (user_id) DO UPDATE SET
       institution_id = EXCLUDED.institution_id,
       roll_number = EXCLUDED.roll_number,
       registration_number = EXCLUDED.registration_number,
       degree = EXCLUDED.degree,
       branch = EXCLUDED.branch,
       academic_year = EXCLUDED.academic_year,
       graduation_year = EXCLUDED.graduation_year,
       cgpa = EXCLUDED.cgpa,
       father_name = EXCLUDED.father_name,
       mother_name = EXCLUDED.mother_name,
       gender = EXCLUDED.gender,
       aadhaar_masked = EXCLUDED.aadhaar_masked,
       photo_reference = EXCLUDED.photo_reference,
       medium_of_instruction = EXCLUDED.medium_of_instruction,
       exam_month = EXCLUDED.exam_month,
       exam_year = EXCLUDED.exam_year,
       class_division = EXCLUDED.class_division,
       updated_at = NOW()
     RETURNING *`,
    [
      userId,
      institutionId,
      profile.rollNumber,
      profile.registrationNumber,
      profile.degree,
      profile.branch,
      profile.academicYear,
      profile.graduationYear,
      profile.cgpa,
      profile.fatherName || '',
      profile.motherName || '',
      profile.gender || 'UNSPECIFIED',
      profile.aadhaarMasked || '',
      profile.photoReference || '',
      profile.mediumOfInstruction || 'English',
      profile.examMonth || '',
      profile.examYear ?? null,
      profile.classDivision || '',
    ]
  );
  return res.rows[0];
}

async function updateInstitution(id, payload) {
  const fieldMap = {
    institutionName: 'institution_name',
    address: 'address',
    pincode: 'pincode',
    autonomousStatus: 'autonomous_status',
    accreditationInfo: 'accreditation_info',
    affiliatedUniversity: 'affiliated_university',
    logoReference: 'logo_reference',
    emblemReference: 'emblem_reference',
    controllerSignatureReference: 'controller_signature_reference',
    principalSignatureReference: 'principal_signature_reference',
    officialSealLeftReference: 'official_seal_left_reference',
    officialSealRightReference: 'official_seal_right_reference',
    issuerDid: 'issuer_did',
    status: 'status',
  };

  const sets = [];
  const params = [id];
  let idx = 2;
  for (const [jsKey, colName] of Object.entries(fieldMap)) {
    if (payload[jsKey] !== undefined) {
      sets.push(`${colName} = $${idx++}`);
      params.push(payload[jsKey]);
    }
  }
  if (sets.length === 0) {
    return getInstitutionById(id);
  }
  sets.push('updated_at = NOW()');

  const res = await query(
    `UPDATE institutions SET ${sets.join(', ')} WHERE id = $1 RETURNING *`,
    params
  );
  return res.rows[0] || null;
}

async function markVerifierReviewed(userId, reviewerId) {
  await query(
    `UPDATE verifier_profiles
     SET reviewed_by = $2, reviewed_at = NOW(), updated_at = NOW()
     WHERE user_id = $1`,
    [userId, reviewerId]
  );
}

async function bulkCreateUsers(items, institutionId) {
  return withTransaction(async (client) => {
    const rolesRes = await client.query(`SELECT id, role_name FROM roles WHERE role_name IN ('ISSUER', 'HOLDER')`);
    const roleMap = new Map(rolesRes.rows.map((r) => [r.role_name, r.id]));

    const created = [];
    const errors = [];

    for (const item of items) {
      const roleId = roleMap.get(item.roleName);
      if (!roleId) {
        errors.push({ row: item.row, email: item.email, error: `Invalid role: ${item.roleName}` });
        continue;
      }

      await client.query('SAVEPOINT sp_bulk_row');
      try {
        const resolvedDid =
          item.did && String(item.did).trim() ? String(item.did).trim() : generateUniqueDid(item.roleName);
        const userRes = await client.query(
          `INSERT INTO users (full_name, email, did, role_id, institution_id, account_status)
           VALUES ($1, $2, $3, $4, $5, 'ACTIVE')
           RETURNING id, full_name, email, did, institution_id, account_status, created_at`,
          [item.fullName, item.email, resolvedDid, roleId, institutionId || null]
        );
        const insertedUser = userRes.rows[0];

        if (item.roleName === 'HOLDER' && item.studentProfile && institutionId) {
          const sp = item.studentProfile;
          await client.query(
            `INSERT INTO student_profiles (
              user_id, institution_id, roll_number, registration_number,
              degree, branch, academic_year, graduation_year, cgpa,
              father_name, mother_name, gender, aadhaar_masked, photo_reference,
              medium_of_instruction, exam_month, exam_year, class_division
            ) VALUES (
              $1, $2, $3, $4,
              $5, $6, $7, $8, $9,
              $10, $11, $12, $13, $14,
              $15, $16, $17, $18
            )`,
            [
              insertedUser.id,
              institutionId,
              sp.rollNumber,
              sp.registrationNumber,
              sp.degree,
              sp.branch,
              sp.academicYear,
              sp.graduationYear,
              sp.cgpa,
              sp.fatherName || '',
              sp.motherName || '',
              sp.gender || 'UNSPECIFIED',
              sp.aadhaarMasked || '',
              sp.photoReference || '',
              sp.mediumOfInstruction || 'English',
              sp.examMonth || '',
              sp.examYear ?? null,
              sp.classDivision || '',
            ]
          );
        }

        await client.query('RELEASE SAVEPOINT sp_bulk_row');
        created.push({ ...insertedUser, role_name: item.roleName });
      } catch (err) {
        await client.query('ROLLBACK TO SAVEPOINT sp_bulk_row');
        errors.push({
          row: item.row,
          email: item.email,
          error:
            err.code === '23505'
              ? 'Duplicate email, DID, roll number, or registration number.'
              : err.message,
        });
      }
    }

    return { created, errors };
  });
}

async function deleteUserById(id) {
  return withTransaction(async (client) => {
    await client.query(
      `DELETE FROM failed_verification_logs
       WHERE verification_log_id IN (SELECT id FROM verification_logs WHERE verifier_id = $1)`,
      [id]
    );
    await client.query(`DELETE FROM verification_logs WHERE verifier_id = $1`, [id]);
    await client.query(
      `DELETE FROM credentials
       WHERE holder_id = $1
          OR issuer_id = $1
          OR template_id IN (SELECT id FROM certificate_templates WHERE created_by = $1)`,
      [id]
    );
    await client.query(`DELETE FROM certificate_templates WHERE created_by = $1`, [id]);
    const res = await client.query(`DELETE FROM users WHERE id = $1 RETURNING id, email, full_name`, [id]);
    return res.rows[0] || null;
  });
}

async function deleteUsersByRole(roleName) {
  return withTransaction(async (client) => {
    const targetIdsRes = await client.query(
      `SELECT u.id
       FROM users u
       JOIN roles r ON r.id = u.role_id
       WHERE r.role_name = $1`,
      [roleName]
    );
    const targetIds = targetIdsRes.rows.map((r) => r.id);
    if (targetIds.length === 0) {
      return { deletedCount: 0, skippedCount: 0 };
    }

    await client.query(
      `DELETE FROM failed_verification_logs
       WHERE verification_log_id IN (SELECT id FROM verification_logs WHERE verifier_id = ANY($1::uuid[]))`,
      [targetIds]
    );
    await client.query(`DELETE FROM verification_logs WHERE verifier_id = ANY($1::uuid[])`, [targetIds]);
    await client.query(
      `DELETE FROM credentials
       WHERE holder_id = ANY($1::uuid[])
          OR issuer_id = ANY($1::uuid[])
          OR template_id IN (SELECT id FROM certificate_templates WHERE created_by = ANY($1::uuid[]))`,
      [targetIds]
    );
    await client.query(`DELETE FROM certificate_templates WHERE created_by = ANY($1::uuid[])`, [targetIds]);
    const delRes = await client.query(
      `DELETE FROM users WHERE id = ANY($1::uuid[]) RETURNING id`,
      [targetIds]
    );

    return { deletedCount: delRes.rowCount || 0, skippedCount: 0 };
  });
}

module.exports = {
  findUserById,
  findUserByDidAndRole,
  findUserByEmail,
  findActiveUserByEmailAndRole,
  findAdminByEmailWithPassword,
  findVerifierByEmailWithPassword,
  createPendingVerifier,
  listActiveAdminIds,
  markVerifierReviewed,
  listUsers,
  listHolders,
  createUser,
  bulkCreateUsers,
  updateUser,
  deleteUserById,
  deleteUsersByRole,
  updateUserRole,
  updateUserStatus,
  touchLastLogin,
  listRoles,
  listInstitutions,
  getPrimaryInstitution,
  getInstitutionById,
  upsertStudentProfile,
  updateInstitution,
};
