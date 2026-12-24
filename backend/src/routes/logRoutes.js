const express = require('express');
const { PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requirePermission } = require('../middleware/authMiddleware');
const logController = require('../controllers/logController');

const router = express.Router();

router.use(authenticateSession);

router.get('/verification', requirePermission(PERMISSIONS.LOGS_VERIFICATION_VIEW_ALL), logController.listVerificationLogs);
<<<<<<< HEAD
router.delete('/verification/:id', requirePermission(PERMISSIONS.LOGS_VERIFICATION_VIEW_ALL), logController.deleteVerificationLog);
=======
router.delete('/verification', requirePermission(PERMISSIONS.LOGS_VERIFICATION_VIEW_ALL), logController.deleteAllVerificationLogs);
router.delete('/verification/:id', requirePermission(PERMISSIONS.LOGS_VERIFICATION_VIEW_ALL), logController.deleteVerificationLog);

>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
router.get(
  '/failed-verifications',
  requirePermission(PERMISSIONS.LOGS_FAILURE_VIEW),
  logController.listFailedVerifications
);
router.delete(
<<<<<<< HEAD
  '/failed-verifications/:id',
  requirePermission(PERMISSIONS.LOGS_FAILURE_VIEW),
  logController.deleteFailedVerification
=======
  '/failed-verifications',
  requirePermission(PERMISSIONS.LOGS_FAILURE_VIEW),
  logController.deleteAllFailedVerifications
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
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
router.delete(
  '/failed-verifications/:id',
  requirePermission(PERMISSIONS.LOGS_FAILURE_VIEW),
  logController.deleteFailedVerification
);

router.get('/audit', requirePermission(PERMISSIONS.LOGS_AUDIT_VIEW), logController.listAuditLogs);
<<<<<<< HEAD
router.delete('/audit/:id', requirePermission(PERMISSIONS.LOGS_AUDIT_VIEW), logController.deleteAuditLog);
=======
router.delete('/audit', requirePermission(PERMISSIONS.LOGS_AUDIT_VIEW), logController.deleteAllAuditLogs);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5

module.exports = router;
