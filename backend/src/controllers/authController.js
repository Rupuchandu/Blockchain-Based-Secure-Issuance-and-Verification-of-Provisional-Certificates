const { env } = require('../config/env');
const { sendSuccess } = require('../utils/response');
const { SESSION_COOKIE_NAME } = require('../middleware/authMiddleware');
const authService = require('../services/auth/authService');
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
    // Issue a fresh CSRF token tied to the active session
    const rawCsrf = generateSecureToken(24);
    await sessionRepo.rotateCsrfToken(req.session.id, sha256Hex(rawCsrf));

    return sendSuccess(res, 200, 'Session active.', {
      authenticated: true,
      user: req.user,
      csrfToken: rawCsrf,
      expiresAt: req.session.expiresAt,
      integrationMode: env.credentialIntegrationMode,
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

module.exports = {
  createChallenge,
  checkEmailChallenge,
  adminLogin,
  verifierRegister,
  verifierLogin,
  verifyProof,
  devWalletSign,
  getSession,
  getProfile,
  logout,
};
