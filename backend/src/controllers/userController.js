const { sendSuccess } = require('../utils/response');
const { NotFoundError, BadRequestError } = require('../utils/errors');
<<<<<<< HEAD
const { createUserSchema } = require('../validators/schemas');
const { hashPassword, generateUniqueDid } = require('../utils/crypto');
=======
const { parsePagination } = require('../utils/pagination');
const { maskAadhaar } = require('../services/credentials/pdfService');
const { generateUniqueDid } = require('../utils/crypto');
const { bulkUserItemSchema } = require('../validators/schemas');
const biometricService = require('../services/auth/biometricService');
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
const userRepo = require('../repositories/userRepository');
const sessionRepo = require('../repositories/sessionRepository');
const auditRepo = require('../repositories/auditRepository');
const notificationRepo = require('../repositories/notificationRepository');

const AUTO_DID_ROLES = new Set(['ISSUER', 'HOLDER', 'VERIFIER']);

function resolveUserDid(did, roleName) {
  const trimmed = typeof did === 'string' ? did.trim() : '';
  if (trimmed) return trimmed;
  return AUTO_DID_ROLES.has(roleName) ? generateUniqueDid() : null;
}

async function listUsers(req, res, next) {
  try {
    const { search = '', role = '', status = '', sortBy = 'created_at', sortDir = 'desc' } = req.query;
    const { page, limit } = parsePagination(req.query.page, req.query.limit, 10, 100);
    const data = await userRepo.listUsers({
      search,
      role,
      status,
      page,
      limit,
      sortBy,
      sortDir,
    });
    return sendSuccess(res, 200, 'Users retrieved successfully.', data);
  } catch (err) {
    return next(err);
  }
}

async function listHolders(req, res, next) {
  try {
    const holders = await userRepo.listHolders();
    return sendSuccess(res, 200, 'Holders retrieved successfully.', { items: holders });
  } catch (err) {
    return next(err);
  }
}

async function getUser(req, res, next) {
  try {
    const user = await userRepo.findUserById(req.params.id);
    if (!user) throw new NotFoundError('User not found.');
    return sendSuccess(res, 200, 'User retrieved successfully.', { user });
  } catch (err) {
    return next(err);
  }
}

async function createUser(req, res, next) {
  try {
    let institutionId = req.body.institutionId || null;
    if (!institutionId && req.body.roleName !== 'VERIFIER') {
      const primary = await userRepo.getPrimaryInstitution();
      institutionId = primary?.id || null;
    }

<<<<<<< HEAD
    const { password, ...rest } = req.body;
    const passwordHash = password ? hashPassword(password) : null;

    const user = await userRepo.createUser({
      ...rest,
      did: resolveUserDid(rest.did, rest.roleName),
      passwordHash,
=======
    let studentProfile = req.body.studentProfile || null;
    if (studentProfile) {
      studentProfile = {
        ...studentProfile,
        aadhaarMasked: studentProfile.aadhaarMasked
          ? maskAadhaar(studentProfile.aadhaarMasked)
          : maskAadhaar(studentProfile.aadhaarNumber),
      };
    }

    const user = await userRepo.createUser({
      ...req.body,
      did: req.body.did && String(req.body.did).trim() ? String(req.body.did).trim() : generateUniqueDid(req.body.roleName),
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
      institutionId,
      studentProfile,
    });

    const biometricEmail = await biometricService.issueEnrollmentEmailForUser(user);

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USER_CREATED',
      resourceType: 'USER',
      resourceId: user.id,
      result: 'SUCCESS',
      metadata: {
        role: user.role_name,
        email: user.email,
        biometricEmailMode: biometricEmail?.mode || null,
      },
    });

    return sendSuccess(res, 201, 'User created successfully.', { user, biometricEmail });
  } catch (err) {
    return next(err);
  }
}

function getBulkUserPayload(row, roleName, institutionId) {
  const cleanRow = { ...row, did: row.did === '' ? null : row.did, roleName };
  if (roleName === 'HOLDER') {
    const requiredProfileFields = [
      'rollNumber',
      'registrationNumber',
      'degree',
      'branch',
      'academicYear',
      'graduationYear',
      'cgpa',
    ];
    const profile = cleanRow.studentProfile;
    const missingFields = requiredProfileFields.filter(
      (field) => profile?.[field] === undefined || profile[field] === null || profile[field] === ''
    );
    if (missingFields.length > 0) {
      return {
        error: missingFields.map((field) => ({
          path: `studentProfile.${field}`,
          message: 'This field is required for holder enrollment.',
        })),
      };
    }
  }
  const parsed = createUserSchema.safeParse(cleanRow);
  if (!parsed.success) {
    return {
      error: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    };
  }
  if (roleName === 'HOLDER' && !parsed.data.studentProfile) {
    return { error: [{ path: 'studentProfile', message: 'Student profile details are required for holders.' }] };
  }
  if (roleName === 'HOLDER' && !institutionId) {
    return { error: [{ path: 'studentProfile', message: 'An institution is required to enroll holders.' }] };
  }
  return { user: parsed.data };
}

async function prepareBulkUsers(roleName, inputRows) {
  let institutionId = null;
  if (roleName !== 'VERIFIER') {
    const primary = await userRepo.getPrimaryInstitution();
    institutionId = primary?.id || null;
  }

  const rows = [];
  const seen = new Set();
  for (let index = 0; index < inputRows.length; index += 1) {
    const parsed = getBulkUserPayload(inputRows[index], roleName, institutionId);
    if (parsed.error) {
      rows.push({ rowNumber: index + 2, status: 'invalid', errors: parsed.error });
      continue;
    }

    const user = parsed.user;
    user.institutionId = institutionId;
    const keys = [
      `email:${user.email.toLowerCase()}`,
      ...(user.did ? [`did:${user.did}`] : []),
      ...(user.studentProfile
        ? [
            `roll:${user.studentProfile.rollNumber.toLowerCase()}`,
            `registration:${user.studentProfile.registrationNumber.toLowerCase()}`,
          ]
        : []),
    ];
    if (keys.some((key) => seen.has(key))) {
      rows.push({ rowNumber: index + 2, status: 'duplicate', errors: ['Duplicates an earlier row in this file.'] });
      continue;
    }
    keys.forEach((key) => seen.add(key));

    if (await userRepo.findBulkUserDuplicate({ ...user, institutionId })) {
      rows.push({ rowNumber: index + 2, status: 'duplicate', errors: ['Email, DID, roll number, or registration number already exists.'] });
      continue;
    }
    rows.push({ rowNumber: index + 2, status: 'valid', user });
  }

  return { institutionId, rows };
}

async function validateBulkUsers(req, res, next) {
  try {
    const { roleName, users } = req.body;
    const preview = await prepareBulkUsers(roleName, users);
    const counts = preview.rows.reduce(
      (summary, row) => {
        summary[row.status] += 1;
        return summary;
      },
      { valid: 0, duplicate: 0, invalid: 0 }
    );
    return sendSuccess(res, 200, 'Bulk enrollment data validated.', { ...preview, counts });
  } catch (err) {
    return next(err);
  }
}

async function createBulkUsers(req, res, next) {
  try {
    const { roleName, users } = req.body;
    const preview = await prepareBulkUsers(roleName, users);
    const validRows = preview.rows.filter((row) => row.status === 'valid');
    let duplicateIndexes = [];

    if (validRows.length > 0) {
      const result = await userRepo.createBulkUsers({
        users: validRows.map((row) => {
          const { password, ...rest } = row.user;
          return {
            ...rest,
            did: resolveUserDid(rest.did, rest.roleName),
            passwordHash: password ? hashPassword(password) : null,
          };
        }),
        institutionId: preview.institutionId,
        createdBy: req.user.id,
      });
      duplicateIndexes = result.duplicateIndexes;
    }

    duplicateIndexes.forEach((index) => {
      validRows[index].status = 'duplicate';
      validRows[index].errors = ['Email, DID, roll number, or registration number was registered concurrently.'];
    });
    const counts = preview.rows.reduce(
      (summary, row) => {
        if (row.status === 'valid') summary.registered += 1;
        else summary[row.status] += 1;
        return summary;
      },
      { registered: 0, duplicate: 0, invalid: 0 }
    );
    counts.registered = validRows.length - duplicateIndexes.length;

    return sendSuccess(res, 201, 'Bulk enrollment completed.', { rows: preview.rows, counts });
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const existing = await userRepo.findUserById(req.params.id);
    if (!existing) throw new NotFoundError('User not found.');
    const hasDid = Object.prototype.hasOwnProperty.call(req.body, 'did');
    const resolvedDid = hasDid
      ? resolveUserDid(req.body.did, existing.role_name)
      : resolveUserDid(existing.did, existing.role_name);
    const updated = await userRepo.updateUser(req.params.id, {
      fullName: req.body.fullName,
      email: req.body.email,
      did: resolvedDid,
      hasDid: hasDid || !existing.did,
      institutionId: req.body.institutionId,
    });
    if (!updated) throw new NotFoundError('User not found.');

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USER_UPDATED',
      resourceType: 'USER',
      resourceId: updated.id,
      result: 'SUCCESS',
      metadata: {},
    });

    return sendSuccess(res, 200, 'User updated successfully.', { user: updated });
  } catch (err) {
    return next(err);
  }
}

async function updateUserRole(req, res, next) {
  try {
    if (req.params.id === req.user.id && req.body.roleName !== req.user.role) {
      throw new BadRequestError('Administrators cannot downgrade or reassign their own active role.');
    }
    const updated = await userRepo.updateUserRole(req.params.id, req.body.roleName);
    if (!updated) throw new NotFoundError('User or role not found.');

    await sessionRepo.revokeAllUserSessions(updated.id);
    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USER_ROLE_UPDATED',
      resourceType: 'USER',
      resourceId: updated.id,
      result: 'SUCCESS',
      metadata: { newRole: req.body.roleName },
    });

    return sendSuccess(res, 200, 'User role updated successfully.', { user: updated });
  } catch (err) {
    return next(err);
  }
}

async function updateUserStatus(req, res, next) {
  try {
    if (req.params.id === req.user.id && req.body.accountStatus !== 'ACTIVE') {
      throw new BadRequestError('Administrators cannot deactivate their own active account.');
    }
    const updated = await userRepo.updateUserStatus(req.params.id, req.body.accountStatus);
    if (!updated) throw new NotFoundError('User not found.');

    if (req.body.accountStatus !== 'ACTIVE') {
      await sessionRepo.revokeAllUserSessions(updated.id);
    }

    if (updated.role_name === 'VERIFIER' && ['ACTIVE', 'REJECTED'].includes(req.body.accountStatus)) {
      await userRepo.markVerifierReviewed(updated.id, req.user.id).catch(() => {});
      await notificationRepo
        .createNotification({
          userId: updated.id,
          title:
            req.body.accountStatus === 'ACTIVE'
              ? 'Verifier Account Approved'
              : 'Verifier Account Request Rejected',
          message:
            req.body.accountStatus === 'ACTIVE'
              ? 'Your verifier account has been approved by the administrator. You can now sign in with your email and password.'
              : 'Your verifier account request was rejected by the administrator.',
          notificationType: req.body.accountStatus === 'ACTIVE' ? 'SUCCESS' : 'WARNING',
        })
        .catch(() => {});
    }

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USER_STATUS_UPDATED',
      resourceType: 'USER',
      resourceId: updated.id,
      result: 'SUCCESS',
      metadata: { accountStatus: req.body.accountStatus },
    });

    return sendSuccess(res, 200, 'User status updated successfully.', { user: updated });
  } catch (err) {
    return next(err);
  }
}

async function archiveUser(req, res, next) {
  try {
    if (req.params.id === req.user.id) {
      throw new BadRequestError('Administrators cannot delete their own active account.');
    }
    const deleted = await userRepo.deleteUser(req.params.id);
    if (!deleted) throw new NotFoundError('Active user not found.');

    if (deleted.deletedMode === 'ARCHIVED') {
      await sessionRepo.revokeAllUserSessions(deleted.id);
    }
    await auditRepo.logEvent({
      userId: req.user.id,
      action: deleted.deletedMode === 'HARD' ? 'USER_DELETED' : 'USER_ARCHIVED',
      resourceType: 'USER',
      resourceId: deleted.id,
      result: 'SUCCESS',
      metadata: { email: deleted.email, deletedMode: deleted.deletedMode },
    });

    return sendSuccess(res, 200, 'User deleted successfully.', { user: deleted });
  } catch (err) {
    return next(err);
  }
}

async function listRoles(req, res, next) {
  try {
    const roles = await userRepo.listRoles();
    return sendSuccess(res, 200, 'Roles retrieved successfully.', { items: roles });
  } catch (err) {
    return next(err);
  }
}

async function getInstitution(req, res, next) {
  try {
    const inst = req.user.institutionId
      ? await userRepo.getInstitutionById(req.user.institutionId)
      : await userRepo.getPrimaryInstitution();
    return sendSuccess(res, 200, 'Institution settings retrieved.', { institution: inst });
  } catch (err) {
    return next(err);
  }
}

async function updateInstitution(req, res, next) {
  try {
    const current = req.user.institutionId
      ? await userRepo.getInstitutionById(req.user.institutionId)
      : await userRepo.getPrimaryInstitution();
    if (!current) throw new NotFoundError('Institution record not found.');

    const updated = await userRepo.updateInstitution(current.id, req.body);
    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'INSTITUTION_UPDATED',
      resourceType: 'INSTITUTION',
      resourceId: current.id,
      result: 'SUCCESS',
    });

    return sendSuccess(res, 200, 'Institution settings updated successfully.', { institution: updated });
  } catch (err) {
    return next(err);
  }
}

async function listInstitutions(req, res, next) {
  try {
    const items = await userRepo.listInstitutions();
    return sendSuccess(res, 200, 'Institutions retrieved successfully.', { items });
  } catch (err) {
    return next(err);
  }
}

async function upsertStudentProfile(req, res, next) {
  try {
    const user = await userRepo.findUserById(req.params.id);
    if (!user) throw new NotFoundError('User not found.');
    if (user.role_name !== 'HOLDER') {
      throw new BadRequestError('Student academic profiles can only be assigned to HOLDER accounts.');
    }

    let institutionId = user.institution_id;
    if (!institutionId) {
      const primary = await userRepo.getPrimaryInstitution();
      institutionId = primary?.id;
    }
    if (!institutionId) {
      throw new BadRequestError('No active institution found for this student profile.');
    }

    const studentProfile = await userRepo.upsertStudentProfile(user.id, institutionId, {
      ...req.body,
      aadhaarMasked: req.body.aadhaarMasked
        ? maskAadhaar(req.body.aadhaarMasked)
        : maskAadhaar(req.body.aadhaarNumber),
    });

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'STUDENT_PROFILE_UPDATED',
      resourceType: 'STUDENT_PROFILE',
      resourceId: studentProfile.id,
      result: 'SUCCESS',
      metadata: { holderId: user.id, rollNumber: studentProfile.roll_number },
    });

    return sendSuccess(res, 200, 'Student academic profile saved successfully.', { studentProfile });
  } catch (err) {
    return next(err);
  }
}

async function bulkCreateUsers(req, res, next) {
  try {
    const primary = await userRepo.getPrimaryInstitution();
    const institutionId = primary?.id || null;
    const validItems = [];
    const errors = [];

    for (let i = 0; i < req.body.users.length; i += 1) {
      const rawItem = req.body.users[i];
      const parsed = bulkUserItemSchema.safeParse(rawItem);
      if (!parsed.success) {
        const msg = parsed.error.issues.map((iss) => `${iss.path.join('.') || 'row'}: ${iss.message}`).join('; ');
        errors.push({
          row: i + 1,
          email: rawItem?.email || '',
          error: msg,
        });
        continue;
      }

      const item = parsed.data;
      let studentProfile = item.studentProfile || null;
      if (item.roleName === 'HOLDER' && studentProfile) {
        studentProfile = {
          ...studentProfile,
          aadhaarMasked: studentProfile.aadhaarMasked
            ? maskAadhaar(studentProfile.aadhaarMasked)
            : maskAadhaar(studentProfile.aadhaarNumber),
        };
      }

      validItems.push({
        row: i + 1,
        fullName: item.fullName,
        email: item.email.toLowerCase(),
        did: item.did && String(item.did).trim() ? String(item.did).trim() : generateUniqueDid(item.roleName),
        roleName: item.roleName,
        studentProfile: item.roleName === 'HOLDER' ? studentProfile : null,
      });
    }

    const dbResult = validItems.length > 0
      ? await userRepo.bulkCreateUsers(validItems, institutionId)
      : { created: [], errors: [] };

    const bulkEmailSummary = await biometricService.issueEnrollmentEmailsForBulkUsers(dbResult.created);
    const emailsDispatched = bulkEmailSummary.queued || 0;

    const allErrors = [...errors, ...dbResult.errors].sort((a, b) => a.row - b.row);

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USERS_BULK_IMPORTED',
      resourceType: 'USER',
      result: allErrors.length === 0 ? 'SUCCESS' : 'PARTIAL',
      metadata: {
        createdCount: dbResult.created.length,
        failedCount: allErrors.length,
        emailsDispatched,
      },
    });

    return sendSuccess(
      res,
      dbResult.created.length > 0 ? 201 : 400,
      `Imported ${dbResult.created.length} user(s).`,
      {
        createdCount: dbResult.created.length,
        failedCount: allErrors.length,
        emailsDispatched,
        created: dbResult.created,
        errors: allErrors,
      }
    );
  } catch (err) {
    return next(err);
  }
}

async function deleteUser(req, res, next) {
  try {
    if (req.params.id === req.user.id) {
      throw new BadRequestError('Administrators cannot delete their own active account.');
    }
    const existing = await userRepo.findUserById(req.params.id);
    if (!existing) throw new NotFoundError('User not found.');
    if (existing.role_name === 'ADMIN') {
      throw new BadRequestError('Administrator accounts cannot be deleted.');
    }

    try {
      await userRepo.deleteUserById(req.params.id);
    } catch (err) {
      if (err.code === '23503') {
        throw new BadRequestError(
          'Cannot delete this user because they have associated certificates, templates, or verification logs. Deactivate the account instead.'
        );
      }
      throw err;
    }

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USER_DELETED',
      resourceType: 'USER',
      resourceId: req.params.id,
      result: 'SUCCESS',
      metadata: { email: existing.email, role: existing.role_name },
    });

    return sendSuccess(res, 200, 'User deleted successfully.', { id: req.params.id });
  } catch (err) {
    return next(err);
  }
}

async function deleteUsersByRole(req, res, next) {
  try {
    const roleName = String(req.params.roleName || '').toUpperCase();
    if (!['ISSUER', 'HOLDER'].includes(roleName)) {
      throw new BadRequestError('Bulk deletion is only supported for ISSUER or HOLDER roles.');
    }

    const result = await userRepo.deleteUsersByRole(roleName);

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USERS_BULK_DELETED',
      resourceType: 'USER',
      result: 'SUCCESS',
      metadata: { roleName, ...result },
    });

    return sendSuccess(res, 200, `Deleted ${result.deletedCount} ${roleName.toLowerCase()} account(s).`, result);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  listHolders,
  getUser,
  createUser,
<<<<<<< HEAD
  getBulkUserPayload,
  validateBulkUsers,
  createBulkUsers,
=======
  bulkCreateUsers,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  updateUser,
  deleteUser,
  deleteUsersByRole,
  updateUserRole,
  updateUserStatus,
  archiveUser,
  listRoles,
  listInstitutions,
  getInstitution,
  updateInstitution,
  upsertStudentProfile,
};
