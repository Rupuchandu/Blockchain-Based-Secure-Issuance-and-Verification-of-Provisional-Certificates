const { sendSuccess } = require('../utils/response');
const { NotFoundError, BadRequestError } = require('../utils/errors');
const { parsePagination } = require('../utils/pagination');
const { maskAadhaar } = require('../services/credentials/pdfService');
const { generateUniqueDid } = require('../utils/crypto');
const { bulkUserItemSchema } = require('../validators/schemas');
const biometricService = require('../services/auth/biometricService');
const userRepo = require('../repositories/userRepository');
const sessionRepo = require('../repositories/sessionRepository');
const auditRepo = require('../repositories/auditRepository');
const notificationRepo = require('../repositories/notificationRepository');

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
    const holders = await userRepo.listHolders(req.user.institutionId);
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

async function updateUser(req, res, next) {
  try {
    const updated = await userRepo.updateUser(req.params.id, req.body);
    if (!updated) throw new NotFoundError('User not found.');

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USER_UPDATED',
      resourceType: 'USER',
      resourceId: updated.id,
      result: 'SUCCESS',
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
  bulkCreateUsers,
  updateUser,
  deleteUser,
  deleteUsersByRole,
  updateUserRole,
  updateUserStatus,
  listRoles,
  listInstitutions,
  getInstitution,
  updateInstitution,
  upsertStudentProfile,
};
