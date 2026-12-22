const { sendSuccess } = require('../utils/response');
const { NotFoundError, BadRequestError } = require('../utils/errors');
const { parsePagination } = require('../utils/pagination');
const { maskAadhaar } = require('../services/credentials/pdfService');
const userRepo = require('../repositories/userRepository');
const sessionRepo = require('../repositories/sessionRepository');
const auditRepo = require('../repositories/auditRepository');
const notificationRepo = require('../repositories/notificationRepository');

async function listUsers(req, res, next) {
  try {
    const { search = '', role = '', status = '', sortBy = 'created_at', sortDir = 'desc' } = req.query;
    const { page, limit } = parsePagination(req.query.page, req.query.limit, 10, 50);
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
      institutionId,
      studentProfile,
    });

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'USER_CREATED',
      resourceType: 'USER',
      resourceId: user.id,
      result: 'SUCCESS',
      metadata: { role: user.role_name, email: user.email },
    });

    return sendSuccess(res, 201, 'User created successfully.', { user });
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

module.exports = {
  listUsers,
  listHolders,
  getUser,
  createUser,
  updateUser,
  updateUserRole,
  updateUserStatus,
  listRoles,
  listInstitutions,
  getInstitution,
  updateInstitution,
  upsertStudentProfile,
};
