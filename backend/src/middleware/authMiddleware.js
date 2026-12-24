const { hasPermission } = require('../config/permissions');
const { sha256Hex, timingSafeEqualHex } = require('../utils/crypto');
const { UnauthorizedError, ForbiddenError, BadRequestError } = require('../utils/errors');
const sessionRepo = require('../repositories/sessionRepository');
const auditRepo = require('../repositories/auditRepository');

const SESSION_COOKIE_NAME = 'certverify_session';

async function authenticateSession(req, res, next) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken) {
      return next(new UnauthorizedError('Valid authenticated session is required.'));
    }

    const tokenHash = sha256Hex(rawToken);
    const session = await sessionRepo.findActiveSessionByTokenHash(tokenHash);

    if (!session) {
      return next(new UnauthorizedError('Session is invalid, expired, or has been revoked.'));
    }

    if (session.account_status !== 'ACTIVE') {
      await auditRepo.logEvent({
        userId: session.user_id,
        action: 'SESSION_ACCESS_BLOCKED',
        resourceType: 'SESSION',
        resourceId: session.session_id,
        result: 'DENIED',
        metadata: { reason: `Account status is ${session.account_status}` },
      });
      return next(new ForbiddenError('Your account is not active. Contact an institution administrator.', 'ACCOUNT_INACTIVE'));
    }

    // Validate CSRF token on state-changing HTTP methods
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase())) {
      const csrfHeader = req.get('x-csrf-token');
      if (!csrfHeader || !timingSafeEqualHex(sha256Hex(csrfHeader), session.csrf_token_hash)) {
        await auditRepo.logEvent({
          userId: session.user_id,
          action: 'CSRF_VALIDATION_FAILED',
          resourceType: 'API_REQUEST',
          resourceId: req.originalUrl,
          result: 'DENIED',
          metadata: { method: req.method },
        });
        return next(new ForbiddenError('Invalid or missing CSRF token.', 'CSRF_INVALID'));
      }
    }

    req.user = {
      id: session.user_id,
      fullName: session.full_name,
      email: session.email,
      did: session.did,
      role: session.role_name,
      roleId: session.role_id,
      institutionId: session.institution_id,
      accountStatus: session.account_status,
    };
    req.session = {
      id: session.session_id,
      expiresAt: session.expires_at,
    };

    sessionRepo.touchSessionActivity(session.session_id).catch(() => {});

    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...allowedRoles) {
  return async (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }
    if (!allowedRoles.includes(req.user.role)) {
      await auditRepo.logEvent({
        userId: req.user.id,
        action: 'RBAC_ROLE_DENIED',
        resourceType: 'ENDPOINT',
        resourceId: `${req.method} ${req.originalUrl}`,
        result: 'DENIED',
        metadata: { userRole: req.user.role, requiredRoles: allowedRoles },
      }).catch(() => {});
      return next(new ForbiddenError('You do not have the required role to perform this action.'));
    }
    return next();
  };
}

function requirePermission(permission) {
  return async (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }
    if (!hasPermission(req.user.role, permission)) {
      await auditRepo.logEvent({
        userId: req.user.id,
        action: 'RBAC_PERMISSION_DENIED',
        resourceType: 'ENDPOINT',
        resourceId: `${req.method} ${req.originalUrl}`,
        result: 'DENIED',
        metadata: { userRole: req.user.role, requiredPermission: permission },
      }).catch(() => {});
      return next(new ForbiddenError('You do not have permission to access this resource.'));
    }
    return next();
  };
}

function validateOwnership(getOwnerId) {
  return async (req, res, next) => {
    try {
      const ownerInfo = await getOwnerId(req);
      if (!ownerInfo) {
        return next();
      }
      const { allowed } = ownerInfo;
      if (!allowed) {
        await auditRepo.logEvent({
          userId: req.user?.id || null,
          action: 'OWNERSHIP_CHECK_DENIED',
          resourceType: ownerInfo.resourceType || 'RESOURCE',
          resourceId: ownerInfo.resourceId || req.params.id || null,
          result: 'DENIED',
          metadata: { role: req.user?.role },
        }).catch(() => {});
        return next(new ForbiddenError('Access denied: you do not own or have authorization for this resource.'));
      }
      return next();
    } catch (err) {
      return next(err);
    }
  };
}

function validateRequest(schema, source = 'body') {
  return (req, res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new BadRequestError('Validation failed', details, 'VALIDATION_ERROR'));
    }
    req[source] = parsed.data;
    return next();
  };
}

module.exports = {
  SESSION_COOKIE_NAME,
  authenticateSession,
  requireRole,
  requirePermission,
  validateOwnership,
  validateRequest,
};
