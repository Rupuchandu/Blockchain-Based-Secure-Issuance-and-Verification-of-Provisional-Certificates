const express = require('express');
const rateLimit = require('express-rate-limit');
const { env } = require('../config/env');
const { authenticateSession, validateRequest } = require('../middleware/authMiddleware');
const {
<<<<<<< HEAD
  loginSchema,
  verifierRegisterSchema,
  biometricStatusSchema,
  biometricRegisterSchema,
  biometricVerifyLoginSchema,
  challengeSchema,
=======
  challengeSchema,
  adminLoginSchema,
  checkEmailChallengeSchema,
  biometricRegisterSchema,
  biometricLoginSchema,
  verifierLoginSchema,
  verifierRegisterSchema,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  verifyProofSchema,
  devWalletSignSchema,
} = require('../validators/schemas');
const authController = require('../controllers/authController');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please wait and try again.',
    error: { code: 'RATE_LIMIT_EXCEEDED', details: [] },
  },
});

<<<<<<< HEAD
router.post('/login', authLimiter, validateRequest(loginSchema), authController.login);
router.post('/verifier/register', authLimiter, validateRequest(verifierRegisterSchema), authController.registerVerifier);
router.post('/biometric/status', authLimiter, validateRequest(biometricStatusSchema), authController.getBiometricStatus);
router.post('/biometric/register', authLimiter, validateRequest(biometricRegisterSchema), authController.registerBiometric);
router.post('/biometric/verify-login', authLimiter, validateRequest(biometricVerifyLoginSchema), authController.verifyBiometricLogin);
=======
router.post('/admin-login', authLimiter, validateRequest(adminLoginSchema), authController.adminLogin);
router.post('/verifier/register', authLimiter, validateRequest(verifierRegisterSchema), authController.verifierRegister);
router.post('/verifier-login', authLimiter, validateRequest(verifierLoginSchema), authController.verifierLogin);
router.post('/check-email', authLimiter, validateRequest(checkEmailChallengeSchema), authController.checkEmailChallenge);
router.get('/biometric-enrollment', authLimiter, authController.getBiometricEnrollment);
router.post('/biometric-register', authLimiter, validateRequest(biometricRegisterSchema), authController.registerBiometrics);
router.post('/biometric-login', authLimiter, validateRequest(biometricLoginSchema), authController.verifyBiometricLogin);
router.get('/biometric-login-status', authController.getBiometricLoginStatus);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
router.post('/challenge', authLimiter, validateRequest(challengeSchema), authController.createChallenge);
router.post('/verify-proof', authLimiter, validateRequest(verifyProofSchema), authController.verifyProof);

if (env.nodeEnv !== 'production' && env.authIntegrationMode === 'development_mock') {
  router.post('/dev-wallet-sign', authLimiter, validateRequest(devWalletSignSchema), authController.devWalletSign);
}

router.get('/session', authController.getSession);
router.get('/profile', authenticateSession, authController.getProfile);
router.post('/logout', authenticateSession, authController.logout);

module.exports = router;
