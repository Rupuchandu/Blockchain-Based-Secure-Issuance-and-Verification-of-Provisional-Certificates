const { env } = require('../../config/env');
const { generateSecureToken, sha256Hex, hashPassword, verifyPassword } = require('../../utils/crypto');
const { UnauthorizedError, ForbiddenError, BadRequestError, NotFoundError, ConflictError } = require('../../utils/errors');
const sessionRepo = require('../../repositories/sessionRepository');
const userRepo = require('../../repositories/userRepository');
const biometricRepo = require('../../repositories/biometricRepository');
const auditRepo = require('../../repositories/auditRepository');
const notificationRepo = require('../../repositories/notificationRepository');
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
  if (env.nodeEnv === 'production' || env.credentialIntegrationMode !== 'development_mock') {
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

async function loginAdminWithPassword({ email, password }) {
  const user = await userRepo.findAdminByEmailWithPassword(email);

  if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
    await auditRepo.logEvent({
      userId: user?.id || null,
      action: 'ADMIN_PASSWORD_LOGIN_FAILED',
      resourceType: 'AUTH',
      resourceId: email,
      result: 'FAILURE',
      metadata: { reason: 'Invalid admin email or password' },
    }).catch(() => {});
    throw new UnauthorizedError('Invalid admin email or password.', 'INVALID_CREDENTIALS');
  }

  if (user.account_status !== 'ACTIVE') {
    await auditRepo.logEvent({
      userId: user.id,
      action: 'AUTH_ACCOUNT_INACTIVE',
      resourceType: 'USER',
      resourceId: user.id,
      result: 'DENIED',
      metadata: { accountStatus: user.account_status },
    }).catch(() => {});
    throw new ForbiddenError('This account is currently deactivated or suspended.', 'ACCOUNT_INACTIVE');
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
    action: 'ADMIN_LOGIN_SUCCESS',
    resourceType: 'SESSION',
    resourceId: user.id,
    result: 'SUCCESS',
    metadata: { role: user.role_name, method: 'EMAIL_PASSWORD' },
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

async function createEmailBoundChallenge({ email, intendedRole }) {
  const user = await userRepo.findActiveUserByEmailAndRole(email, intendedRole);
  if (!user) {
    await auditRepo.logEvent({
      action: 'AUTH_EMAIL_LOOKUP_FAILED',
      resourceType: 'AUTH',
      resourceId: email,
      result: 'FAILURE',
      metadata: { intendedRole },
    }).catch(() => {});
    throw new UnauthorizedError(
      `No ${intendedRole.toLowerCase()} account found for the provided email address.`,
      'EMAIL_NOT_FOUND'
    );
  }

  if (user.account_status !== 'ACTIVE') {
    throw new ForbiddenError('This account is currently deactivated or suspended.', 'ACCOUNT_INACTIVE');
  }

  const challengeData = await createLoginChallenge(intendedRole);

  let biometricsEnrolled = false;
  let biometricLoginUrl = '';
  if (['ISSUER', 'HOLDER'].includes(intendedRole)) {
    try {
      const bio = await biometricRepo.findUserBiometrics(user.id);
      biometricsEnrolled = Boolean(bio);
      await biometricRepo.createBiometricLoginSession({
        requestReference: challengeData.requestReference,
        userId: user.id,
        challengeHash: sha256Hex(challengeData.challenge),
        intendedRole,
        expiresAt: new Date(challengeData.expiresAt),
      });
      biometricLoginUrl = `${env.frontendUrl.replace(/\/+$/, '')}/biometric-login?ref=${encodeURIComponent(
        challengeData.requestReference
      )}&challenge=${encodeURIComponent(challengeData.challenge)}&role=${encodeURIComponent(intendedRole)}`;
    } catch (err) {
      if (env.nodeEnv !== 'test') {
        throw err;
      }
    }
  }

  return {
    ...challengeData,
    email: user.email,
    fullName: user.full_name,
    biometricsEnrolled,
    biometricLoginUrl,
  };
}

async function registerVerifier(payload) {
  const existing = await userRepo.findUserByEmail(payload.email);
  if (existing) {
    throw new ConflictError('An account with this email address already exists.', 'EMAIL_ALREADY_EXISTS');
  }

  const passwordHash = hashPassword(payload.password);
  const created = await userRepo.createPendingVerifier({
    fullName: payload.fullName,
    email: payload.email,
    passwordHash,
    profile: {
      mobileNumber: payload.mobileNumber,
      organizationName: payload.organizationName,
      organizationType: payload.organizationType,
      designation: payload.designation,
      organizationAddress: payload.organizationAddress,
      organizationWebsite: payload.organizationWebsite,
    },
  });

  const adminIds = await userRepo.listActiveAdminIds();
  await Promise.all(
    adminIds.map((adminId) =>
      notificationRepo
        .createNotification({
          userId: adminId,
          title: 'New Verifier Account Request',
          message: `${payload.fullName} (${payload.organizationName}) requested verifier access.`,
          notificationType: 'INFO',
        })
        .catch(() => {})
    )
  );

  await auditRepo.logEvent({
    userId: created.id,
    action: 'VERIFIER_REGISTRATION_REQUESTED',
    resourceType: 'USER',
    resourceId: created.id,
    result: 'SUCCESS',
    metadata: {
      email: payload.email,
      organizationName: payload.organizationName,
      organizationType: payload.organizationType,
      designation: payload.designation,
    },
  }).catch(() => {});

  return {
    id: created.id,
    fullName: created.full_name,
    email: created.email,
    accountStatus: created.account_status,
  };
}

async function loginVerifierWithPassword({ email, password }) {
  const user = await userRepo.findVerifierByEmailWithPassword(email);

  if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
    await auditRepo.logEvent({
      userId: user?.id || null,
      action: 'VERIFIER_PASSWORD_LOGIN_FAILED',
      resourceType: 'AUTH',
      resourceId: email,
      result: 'FAILURE',
      metadata: { reason: 'Invalid verifier email or password' },
    }).catch(() => {});
    throw new UnauthorizedError('Invalid verifier email or password.', 'INVALID_CREDENTIALS');
  }

  if (user.account_status === 'PENDING') {
    throw new ForbiddenError(
      'Your verifier account request is pending administrator approval.',
      'ACCOUNT_PENDING_APPROVAL'
    );
  }
  if (user.account_status === 'REJECTED') {
    throw new ForbiddenError(
      'Your verifier account request was rejected by the administrator.',
      'ACCOUNT_REJECTED'
    );
  }
  if (user.account_status !== 'ACTIVE') {
    throw new ForbiddenError('This account is currently deactivated or suspended.', 'ACCOUNT_INACTIVE');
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
    action: 'VERIFIER_LOGIN_SUCCESS',
    resourceType: 'SESSION',
    resourceId: user.id,
    result: 'SUCCESS',
    metadata: { role: user.role_name, method: 'EMAIL_PASSWORD' },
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

async function completeBiometricLoginSession({ requestReference, challenge }) {
  const session = await biometricRepo.findBiometricLoginSession(requestReference);
  if (!session) {
    throw new UnauthorizedError('Biometric login session not found.', 'BIOMETRIC_SESSION_NOT_FOUND');
  }
  if (sha256Hex(challenge) !== session.challenge_hash) {
    throw new UnauthorizedError('Invalid login challenge.', 'CHALLENGE_INVALID');
  }
  if (session.status !== 'VERIFIED') {
    return { status: session.status, authenticated: false };
  }

  const consumed = await biometricRepo.consumeBiometricLoginSession(requestReference);
  if (!consumed) {
    throw new UnauthorizedError('Biometric login session is expired or already used.', 'BIOMETRIC_SESSION_CONSUMED');
  }

  const rawSessionToken = generateSecureToken(32);
  const rawCsrfToken = generateSecureToken(24);
  const sessionExpiresAt = new Date(Date.now() + env.sessionExpiryMinutes * 60 * 1000);

  await sessionRepo.createSession({
    sessionTokenHash: sha256Hex(rawSessionToken),
    userId: session.user_id,
    csrfTokenHash: sha256Hex(rawCsrfToken),
    expiresAt: sessionExpiresAt,
  });

  await userRepo.touchLastLogin(session.user_id);
  await auditRepo.logEvent({
    userId: session.user_id,
    action: 'AUTH_BIOMETRIC_LOGIN_SUCCESS',
    resourceType: 'SESSION',
    resourceId: session.user_id,
    result: 'SUCCESS',
    metadata: {
      role: session.role_name,
      similarityScore: session.similarity_score,
    },
  });

  return {
    status: 'VERIFIED',
    authenticated: true,
    sessionToken: rawSessionToken,
    csrfToken: rawCsrfToken,
    expiresAt: sessionExpiresAt.toISOString(),
    user: {
      id: session.user_id,
      fullName: session.full_name,
      email: session.email,
      did: session.did,
      role: session.role_name,
      institutionId: session.institution_id,
      institutionName: session.institution_name,
      accountStatus: session.account_status,
    },
  };
}

module.exports = {
  createLoginChallenge,
  createEmailBoundChallenge,
  completeBiometricLoginSession,
  loginAdminWithPassword,
  registerVerifier,
  loginVerifierWithPassword,
  verifyLoginProof,
  signDevWalletPresentation,
  logout,
};
