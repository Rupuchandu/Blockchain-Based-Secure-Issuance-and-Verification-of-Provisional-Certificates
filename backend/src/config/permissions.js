const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  ISSUER: 'ISSUER',
  HOLDER: 'HOLDER',
  VERIFIER: 'VERIFIER',
});

const PERMISSIONS = Object.freeze({
  USERS_MANAGE: 'users:manage',
  ROLES_ASSIGN: 'roles:assign',
  INSTITUTION_MANAGE: 'institution:manage',
  TEMPLATES_MANAGE: 'templates:manage',
  CREDENTIALS_ISSUE: 'credentials:issue',
  CREDENTIALS_MONITOR_ALL: 'credentials:monitor_all',
  CREDENTIALS_MANAGE_OWN_ISSUED: 'credentials:manage_own_issued',
  CREDENTIALS_REVOKE: 'credentials:revoke',
  CREDENTIALS_RECEIVE_OWN: 'credentials:receive_own',
  CREDENTIALS_DOWNLOAD_AUTHORIZED: 'credentials:download_authorized',
  CREDENTIALS_SHARE_OWN: 'credentials:share_own',
  CREDENTIALS_VERIFY: 'credentials:verify',
  LOGS_FAILURE_VIEW: 'logs:failure_view',
  LOGS_VERIFICATION_VIEW_ALL: 'logs:verification_view_all',
  LOGS_AUDIT_VIEW: 'logs:audit_view',
  ANALYTICS_SYSTEM_VIEW: 'analytics:system_view',
  ANALYTICS_ISSUER_VIEW: 'analytics:issuer_view',
  BLOCKCHAIN_MONITOR: 'blockchain:monitor',
});

// Enforces exact permission matrix from Section 6:
// - Admin cannot issue credentials or create templates.
// - Issuer cannot manage users or view system failure logs.
// - Holder can only view/download/share own credentials.
// - Verifier can only verify credentials and view own verification history.
const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: new Set([
    PERMISSIONS.USERS_MANAGE,
    PERMISSIONS.ROLES_ASSIGN,
    PERMISSIONS.INSTITUTION_MANAGE,
    PERMISSIONS.CREDENTIALS_MONITOR_ALL,
    PERMISSIONS.CREDENTIALS_REVOKE,
    PERMISSIONS.CREDENTIALS_DOWNLOAD_AUTHORIZED,
    PERMISSIONS.LOGS_FAILURE_VIEW,
    PERMISSIONS.LOGS_VERIFICATION_VIEW_ALL,
    PERMISSIONS.LOGS_AUDIT_VIEW,
    PERMISSIONS.ANALYTICS_SYSTEM_VIEW,
    PERMISSIONS.BLOCKCHAIN_MONITOR,
  ]),
  [ROLES.ISSUER]: new Set([
    PERMISSIONS.TEMPLATES_MANAGE,
    PERMISSIONS.CREDENTIALS_ISSUE,
    PERMISSIONS.CREDENTIALS_MANAGE_OWN_ISSUED,
    PERMISSIONS.CREDENTIALS_REVOKE,
    PERMISSIONS.CREDENTIALS_DOWNLOAD_AUTHORIZED,
    PERMISSIONS.ANALYTICS_ISSUER_VIEW,
  ]),
  [ROLES.HOLDER]: new Set([
    PERMISSIONS.CREDENTIALS_RECEIVE_OWN,
    PERMISSIONS.CREDENTIALS_DOWNLOAD_AUTHORIZED,
    PERMISSIONS.CREDENTIALS_SHARE_OWN,
  ]),
  [ROLES.VERIFIER]: new Set([
    PERMISSIONS.CREDENTIALS_VERIFY,
  ]),
});

function hasPermission(roleName, permission) {
  const perms = ROLE_PERMISSIONS[roleName];
  return Boolean(perms && perms.has(permission));
}

module.exports = {
  ROLES,
  PERMISSIONS,
  ROLE_PERMISSIONS,
  hasPermission,
};
