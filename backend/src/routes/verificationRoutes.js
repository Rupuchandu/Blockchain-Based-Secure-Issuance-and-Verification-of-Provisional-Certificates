const express = require('express');
const { ROLES, PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requireRole, requirePermission, validateRequest } = require('../middleware/authMiddleware');
const { verifyQrSchema, verifyLinkSchema, verifyPresentationSchema } = require('../validators/schemas');
const verificationController = require('../controllers/verificationController');

const router = express.Router();

router.use(authenticateSession);

router.post(
  '/qr',
  requirePermission(PERMISSIONS.CREDENTIALS_VERIFY),
  validateRequest(verifyQrSchema),
  verificationController.verifyQr
);
router.post(
  '/link',
  requirePermission(PERMISSIONS.CREDENTIALS_VERIFY),
  validateRequest(verifyLinkSchema),
  verificationController.verifyLink
);
router.post(
  '/presentation',
  requirePermission(PERMISSIONS.CREDENTIALS_VERIFY),
  validateRequest(verifyPresentationSchema),
  verificationController.verifyPresentation
);
router.get('/history', requirePermission(PERMISSIONS.CREDENTIALS_VERIFY), verificationController.getVerificationHistory);
router.get('/:id', requireRole(ROLES.ADMIN, ROLES.VERIFIER), verificationController.getVerificationDetail);

module.exports = router;
