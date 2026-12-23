const { env } = require('../../config/env');
const { generateSecureToken, sha256Hex, verifyPassword } = require('../../utils/crypto');
const {
  UnauthorizedError,
  ForbiddenError,
  BadRequestError,
  NotFoundError,
} = require('../../utils/errors');
const sessionRepo = require('../../repositories/sessionRepository');
const userRepo = require('../../repositories/userRepository');
const auditRepo = require('../../repositories/auditRepository');
const idsService = require('../blockchain/idsService');

async function createLoginChallenge(intendedRole) {
  const challenge = generateSecureToken(32);
  const challengeHash = sha256Hex(challenge);
  const requestReference = `auth-req-${generateSecureToken(12)}`;
  const expiresAt = new Date(Date.now() + env.challengeExpiryMinutes * 60 * 1000);

  await sessionRepo.createAuthChallenge({
    challengeHash,
    requestReference,
    intendedRole,
    expiresAt,
  });

  const proofRequest = await idsService.createAuthProofRequest({
    challenge,
    requestReference,
    intendedRole,
    expiresAt: expiresAt.toISOString(),
  });

  return {
    challenge,
    requestReference,
    intendedRole,
    expiresAt: expiresAt.toISOString(),
    proofRequest,
  };
}

async function verifyLoginProof({ challenge, requestReference, intendedRole, presentation }) {
  const challengeHash = sha256Hex(challenge);
  const consumed = await sessionRepo.consumeAuthChallenge(challengeHash, intendedRole);

  if (!consumed) {
    await auditRepo.logEvent({
      action: 'AUTH_CHALLENGE_FAILED',
      resourceType: 'AUTH_CHALLENGE',
      resourceId: requestReference,
      result: 'FAILURE',
      metadata: { intendedRole, reason: 'Invalid, expired, or already used challenge' },
    });
    throw new UnauthorizedError('Authentication challenge is invalid, expired, or has already been used.', 'CHALLENGE_INVALID');
  }

  if (consumed.request_reference !== requestReference) {
    throw new UnauthorizedError('Authentication request reference mismatch.', 'REQUEST_REFERENCE_MISMATCH');
  }

  const verification = await idsService.verifyAuthPresentation({
    presentation,
    expectedChallenge: challenge,
    expectedRequestReference: requestReference,
    expectedRole: intendedRole,
  });

  if (!verification.valid) {
    await auditRepo.logEvent({
      action: 'AUTH_PROOF_REJECTED',
      resourceType: 'AUTH_PRESENTATION',
      resourceId: requestReference,
      result: 'FAILURE',
      metadata: { intendedRole, reason: verification.reason },
    });
    throw new UnauthorizedError(verification.reason || 'Cryptographic credential proof verification failed.', 'PROOF_INVALID');
  }

  const user = await userRepo.findUserByDidAndRole(verification.did, intendedRole);
  if (!user) {
    await auditRepo.logEvent({
      action: 'AUTH_USER_NOT_AUTHORIZED',
      resourceType: 'USER',
      resourceId: verification.did,
      result: 'DENIED',
      metadata: { intendedRole },
    });
    throw new ForbiddenError(
      'No authorized account with the selected role matches the presented DID.',
      'DID_NOT_AUTHORIZED'
    );
  }

  if (user.account_status !== 'ACTIVE') {
    await auditRepo.logEvent({
      userId: user.id,
      action: 'AUTH_ACCOUNT_INACTIVE',
      resourceType: 'USER',
      resourceId: user.id,
      result: 'DENIED',
      metadata: { accountStatus: user.account_status },
    });
    throw new ForbiddenError('This account is currently deactivated or suspended.', 'ACCOUNT_INACTIVE');
  }

  // Rotate / issue a fresh session token and CSRF token
  const rawSessionToken = generateSecureToken(32);
  const rawCsrfToken = generateSecureToken(24);
  const sessionExpiresAt = new Date(Date.now() + env.sessionExpiryMinutes * 60 * 1000);

  await sessionRepo.createSession({
    sessionTokenHash: sha256Hex(rawSessionToken),
    userId: user.id,
    csrfTokenHash: sha256Hex(rawCsrfToken),
    expiresAt: sessionExpiresAt,
  });

  await userRepo.touchLastLogin(user.id);
  await auditRepo.logEvent({
    userId: user.id,
    action: 'AUTH_LOGIN_SUCCESS',
    resourceType: 'SESSION',
    resourceId: user.id,
    result: 'SUCCESS',
    metadata: { role: user.role_name, simulated: verification.simulated },
  });

  return {
    sessionToken: rawSessionToken,
    csrfToken: rawCsrfToken,
    expiresAt: sessionExpiresAt.toISOString(),
    simulated: verification.simulated,
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      did: user.did,
      role: user.role_name,
      institutionId: user.institution_id,
      institutionName: user.institution_name,
      accountStatus: user.account_status,
    },
  };
}

async function signDevWalletPresentation({ email, did, intendedRole, challenge, requestReference }) {
  if (env.nodeEnv === 'production' || env.authIntegrationMode !== 'development_mock') {
    throw new NotFoundError('Development wallet helper is disabled.');
  }

  let user = null;
  if (did) {
    user = await userRepo.findUserByDidAndRole(did, intendedRole);
  } else if (email) {
    const byEmail = await userRepo.findUserByEmail(email);
    if (byEmail && byEmail.role_name === intendedRole) {
      user = byEmail;
    }
  }

  if (!user || !user.did) {
    throw new BadRequestError(
      `No active ${intendedRole} account with an enrolled DID found for the provided identifier.`,
      [],
      'DEV_USER_NOT_FOUND'
    );
  }

  return idsService.signDevAuthPresentation({
    did: user.did,
    role: user.role_name,
    email: user.email,
    challenge,
    requestReference,
    audience: env.frontendUrl,
  });
}

async function logout(rawSessionToken, userId) {
  if (rawSessionToken) {
    await sessionRepo.revokeSessionByTokenHash(sha256Hex(rawSessionToken));
  }
  if (userId) {
    await auditRepo.logEvent({
      userId,
      action: 'AUTH_LOGOUT',
      resourceType: 'SESSION',
      resourceId: userId,
      result: 'SUCCESS',
    });
  }
}

async function loginWithPassword({ email, password, intendedRole }) {
  const user = await userRepo.findUserForLoginByEmail(email);
  if (!user) {
    await auditRepo.logEvent({
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'SESSION',
      resourceId: email,
      result: 'FAILURE',
      metadata: { reason: 'User not found', intendedRole: intendedRole || null },
    });
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (intendedRole && user.role_name !== intendedRole) {
    await auditRepo.logEvent({
      userId: user.id,
      action: 'AUTH_ROLE_MISMATCH',
      resourceType: 'SESSION',
      resourceId: user.id,
      result: 'DENIED',
      metadata: { intendedRole, actualRole: user.role_name },
    });
    throw new ForbiddenError(
      `This account is registered as ${user.role_name}, not ${intendedRole}. Please select the correct portal role.`,
      'ROLE_MISMATCH'
    );
  }

  if (user.account_status !== 'ACTIVE') {
    await auditRepo.logEvent({
      userId: user.id,
      action: 'AUTH_ACCOUNT_INACTIVE',
      resourceType: 'USER',
      resourceId: user.id,
      result: 'DENIED',
      metadata: { accountStatus: user.account_status },
    });
    throw new ForbiddenError('This account is currently deactivated or suspended.', 'ACCOUNT_INACTIVE');
  }

  if (!user.password_hash) {
    throw new UnauthorizedError(
      'No password is set for this account. Please ask an administrator to set a password.',
      'PASSWORD_NOT_SET'
    );
  }

  if (!verifyPassword(password, user.password_hash)) {
    await auditRepo.logEvent({
      userId: user.id,
      action: 'AUTH_LOGIN_FAILED',
      resourceType: 'SESSION',
      resourceId: user.id,
      result: 'FAILURE',
      metadata: { reason: 'Invalid password' },
    });
    throw new UnauthorizedError('Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  const rawSessionToken = generateSecureToken(32);
  const rawCsrfToken = generateSecureToken(24);
  const sessionExpiresAt = new Date(Date.now() + env.sessionExpiryMinutes * 60 * 1000);

  await sessionRepo.createSession({
    sessionTokenHash: sha256Hex(rawSessionToken),
    userId: user.id,
    csrfTokenHash: sha256Hex(rawCsrfToken),
    expiresAt: sessionExpiresAt,
  });

  await userRepo.touchLastLogin(user.id);
  await auditRepo.logEvent({
    userId: user.id,
    action: 'AUTH_LOGIN_SUCCESS',
    resourceType: 'SESSION',
    resourceId: user.id,
    result: 'SUCCESS',
    metadata: { role: user.role_name, method: 'PASSWORD' },
  });

  return {
    sessionToken: rawSessionToken,
    csrfToken: rawCsrfToken,
    expiresAt: sessionExpiresAt.toISOString(),
    user: {
      id: user.id,
      fullName: user.full_name,
      email: user.email,
      did: user.did,
      role: user.role_name,
      institutionId: user.institution_id,
      institutionName: user.institution_name,
      accountStatus: user.account_status,
    },
  };
}

module.exports = {
  loginWithPassword,
  createLoginChallenge,
  verifyLoginProof,
  signDevWalletPresentation,
  logout,
};
