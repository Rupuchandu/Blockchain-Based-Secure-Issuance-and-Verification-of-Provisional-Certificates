const { env } = require('../config/env');
const { sendSuccess } = require('../utils/response');
const { SESSION_COOKIE_NAME } = require('../middleware/authMiddleware');
const authService = require('../services/auth/authService');
const biometricService = require('../services/auth/biometricService');
const userRepo = require('../repositories/userRepository');
const { sha256Hex, generateSecureToken } = require('../utils/crypto');
const sessionRepo = require('../repositories/sessionRepository');

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: env.sessionExpiryMinutes * 60 * 1000,
    path: '/',
  };
}

async function login(req, res, next) {
  try {
    const result = await authService.loginWithPassword(req.body);
    res.cookie(SESSION_COOKIE_NAME, result.sessionToken, cookieOptions());
    return sendSuccess(res, 200, 'Signed in successfully.', {
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt,
    });
  } catch (err) {
    return next(err);
  }
}

async function registerVerifier(req, res, next) {
  try {
    const result = await authService.registerVerifierAccount(req.body);
    return sendSuccess(
      res,
      201,
      'Verifier account request submitted for administrator approval.',
      { request: result }
    );
  } catch (err) {
    return next(err);
  }
}

async function getBiometricStatus(req, res, next) {
  try {
    const result = await authService.checkBiometricStatus(req.body);
    return sendSuccess(res, 200, 'Biometric status retrieved.', result);
  } catch (err) {
    return next(err);
  }
}

async function registerBiometric(req, res, next) {
  try {
    const result = await authService.registerFaceBiometrics(req.body);
    return sendSuccess(res, 201, 'Face biometrics registered successfully.', result);
  } catch (err) {
    return next(err);
  }
}

async function verifyBiometricLogin(req, res, next) {
  try {
    const result = await authService.verifyFaceBiometricLogin(req.body);
    res.cookie(SESSION_COOKIE_NAME, result.sessionToken, cookieOptions());
    return sendSuccess(res, 200, 'Face biometric verification succeeded.', {
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt,
    });
  } catch (err) {
    return next(err);
  }
}

async function createChallenge(req, res, next) {
  try {
    const result = await authService.createLoginChallenge(req.body.intendedRole);
    return sendSuccess(res, 200, 'Cryptographic authentication challenge generated.', result);
  } catch (err) {
    return next(err);
  }
}

async function checkEmailChallenge(req, res, next) {
  try {
    const result = await authService.createEmailBoundChallenge(req.body);
    return sendSuccess(res, 200, 'Email verified. Scan the QR code to continue.', result);
  } catch (err) {
    return next(err);
  }
}

async function adminLogin(req, res, next) {
  try {
    const result = await authService.loginAdminWithPassword(req.body);
    res.cookie(SESSION_COOKIE_NAME, result.sessionToken, cookieOptions());
    return sendSuccess(res, 200, 'Admin authenticated successfully.', {
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt,
    });
  } catch (err) {
    return next(err);
  }
}

async function verifierRegister(req, res, next) {
  try {
    const result = await authService.registerVerifier(req.body);
    return sendSuccess(
      res,
      201,
      'Verifier account request submitted. You can sign in once the administrator approves your account.',
      { user: result }
    );
  } catch (err) {
    return next(err);
  }
}

async function verifierLogin(req, res, next) {
  try {
    const result = await authService.loginVerifierWithPassword(req.body);
    res.cookie(SESSION_COOKIE_NAME, result.sessionToken, cookieOptions());
    return sendSuccess(res, 200, 'Verifier authenticated successfully.', {
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt,
    });
  } catch (err) {
    return next(err);
  }
}

async function verifyProof(req, res, next) {
  try {
    const result = await authService.verifyLoginProof(req.body);
    res.cookie(SESSION_COOKIE_NAME, result.sessionToken, cookieOptions());
    return sendSuccess(res, 200, 'Passwordless authentication verified successfully.', {
      user: result.user,
      csrfToken: result.csrfToken,
      expiresAt: result.expiresAt,
      simulated: result.simulated,
    });
  } catch (err) {
    return next(err);
  }
}

async function devWalletSign(req, res, next) {
  try {
    const presentation = await authService.signDevWalletPresentation(req.body);
    return sendSuccess(res, 200, 'Development wallet proof generated (dev-only simulated adapter).', {
      presentation,
    });
  } catch (err) {
    return next(err);
  }
}

async function getSession(req, res, next) {
  try {
<<<<<<< HEAD
    const rawSessionToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawSessionToken) {
      return sendSuccess(res, 200, 'No active session.', {
        authenticated: false,
        user: null,
        integrationMode: env.credentialIntegrationMode,
        authIntegrationMode: env.authIntegrationMode,
      });
    }

    const session = await sessionRepo.findActiveSessionByTokenHash(sha256Hex(rawSessionToken));
    if (!session || session.account_status !== 'ACTIVE') {
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return sendSuccess(res, 200, 'No active session.', {
        authenticated: false,
        user: null,
        integrationMode: env.credentialIntegrationMode,
        authIntegrationMode: env.authIntegrationMode,
      });
    }

    // Issue a fresh CSRF token tied to the active session or reuse safe rotation
    const rawCsrf = generateSecureToken(24);
    const { query } = require('../config/db');
    await query(`UPDATE sessions SET csrf_token_hash = $2 WHERE id = $1`, [session.session_id, sha256Hex(rawCsrf)]);
=======
    // Issue a fresh CSRF token tied to the active session
    const rawCsrf = generateSecureToken(24);
    await sessionRepo.rotateCsrfToken(req.session.id, sha256Hex(rawCsrf));
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

    return sendSuccess(res, 200, 'Session active.', {
      authenticated: true,
      user: {
        id: session.user_id,
        fullName: session.full_name,
        email: session.email,
        did: session.did,
        role: session.role_name,
        institutionId: session.institution_id,
        accountStatus: session.account_status,
      },
      csrfToken: rawCsrf,
      expiresAt: session.expires_at,
      integrationMode: env.credentialIntegrationMode,
      authIntegrationMode: env.authIntegrationMode,
    });
  } catch (err) {
    return next(err);
  }
}

async function getProfile(req, res, next) {
  try {
    const profile = await userRepo.findUserById(req.user.id);
    return sendSuccess(res, 200, 'Profile retrieved successfully.', { profile });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    await authService.logout(rawToken, req.user?.id);
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.nodeEnv === 'production',
      path: '/',
    });
    return sendSuccess(res, 200, 'Logged out successfully.', {});
  } catch (err) {
    return next(err);
  }
}

async function getBiometricEnrollment(req, res, next) {
  try {
    const details = await biometricService.getEnrollmentTokenDetails(String(req.query.token || ''));
    return sendSuccess(res, 200, 'Biometric enrollment token is valid.', details);
  } catch (err) {
    return next(err);
  }
}

async function registerBiometrics(req, res, next) {
  try {
    const result = await biometricService.registerFaceBiometrics(req.body);
    return sendSuccess(res, 201, 'Face biometrics registered successfully. You can now sign in.', result);
  } catch (err) {
    return next(err);
  }
}

async function verifyBiometricLogin(req, res, next) {
  try {
    const { requestReference, challenge, descriptor, sameDevice } = req.body;
    const verification = await biometricService.verifyFaceForLoginSession({
      requestReference,
      challenge,
      descriptor,
    });

    if (sameDevice) {
      const sessionData = await authService.completeBiometricLoginSession({
        requestReference,
        challenge,
      });
      res.cookie(SESSION_COOKIE_NAME, sessionData.sessionToken, cookieOptions());
      return sendSuccess(res, 200, 'Face biometrics matched. Authenticated successfully.', {
        ...verification,
        authenticated: true,
        user: sessionData.user,
        csrfToken: sessionData.csrfToken,
        expiresAt: sessionData.expiresAt,
      });
    }

    return sendSuccess(res, 200, 'Face biometrics matched. Completing login on your browser...', {
      ...verification,
      authenticated: false,
    });
  } catch (err) {
    return next(err);
  }
}

async function getBiometricLoginStatus(req, res, next) {
  try {
    const requestReference = String(req.query.requestReference || '');
    const challenge = String(req.query.challenge || '');
    const result = await authService.completeBiometricLoginSession({ requestReference, challenge });

    if (result.authenticated) {
      res.cookie(SESSION_COOKIE_NAME, result.sessionToken, cookieOptions());
      return sendSuccess(res, 200, 'Face biometrics verified. Authenticated successfully.', {
        status: 'VERIFIED',
        authenticated: true,
        user: result.user,
        csrfToken: result.csrfToken,
        expiresAt: result.expiresAt,
      });
    }

    return sendSuccess(res, 200, 'Waiting for face biometric verification.', {
      status: result.status,
      authenticated: false,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  registerVerifier,
  getBiometricStatus,
  registerBiometric,
  verifyBiometricLogin,
  createChallenge,
  checkEmailChallenge,
  getBiometricEnrollment,
  registerBiometrics,
  verifyBiometricLogin,
  getBiometricLoginStatus,
  adminLogin,
  verifierRegister,
  verifierLogin,
  verifyProof,
  devWalletSign,
  getSession,
  getProfile,
  logout,
};
