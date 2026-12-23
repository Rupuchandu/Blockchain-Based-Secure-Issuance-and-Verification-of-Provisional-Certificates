const express = require('express');
const { PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requirePermission } = require('../middleware/authMiddleware');
const logController = require('../controllers/logController');

const router = express.Router();

router.use(authenticateSession);

router.get('/verification', requirePermission(PERMISSIONS.LOGS_VERIFICATION_VIEW_ALL), logController.listVerificationLogs);
router.delete('/verification/:id', requirePermission(PERMISSIONS.LOGS_VERIFICATION_VIEW_ALL), logController.deleteVerificationLog);
router.get(
  '/failed-verifications',
  requirePermission(PERMISSIONS.LOGS_FAILURE_VIEW),
  logController.listFailedVerifications
);
router.delete(
  '/failed-verifications/:id',
  requirePermission(PERMISSIONS.LOGS_FAILURE_VIEW),
  logController.deleteFailedVerification
);
router.get(
  '/failed-verifications/export',
  requirePermission(PERMISSIONS.LOGS_FAILURE_VIEW),
  logController.exportFailedVerificationsCsv
);
router.get(
  '/failed-verifications/:id',
  requirePermission(PERMISSIONS.LOGS_FAILURE_VIEW),
  logController.getFailedVerificationDetail
);
router.get('/audit', requirePermission(PERMISSIONS.LOGS_AUDIT_VIEW), logController.listAuditLogs);
router.delete('/audit/:id', requirePermission(PERMISSIONS.LOGS_AUDIT_VIEW), logController.deleteAuditLog);

module.exports = router;
