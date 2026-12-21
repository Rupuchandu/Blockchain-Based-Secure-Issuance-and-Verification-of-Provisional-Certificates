const express = require('express');
const { ROLES, PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requireRole, requirePermission, validateRequest } = require('../middleware/authMiddleware');
const { issueCredentialSchema, revokeCredentialSchema } = require('../validators/schemas');
const credentialController = require('../controllers/credentialController');

const router = express.Router();

router.use(authenticateSession);

router.post(
  '/issue',
  requirePermission(PERMISSIONS.CREDENTIALS_ISSUE),
  validateRequest(issueCredentialSchema),
  credentialController.issueCredential
);
router.get('/', requireRole(ROLES.ADMIN, ROLES.ISSUER, ROLES.HOLDER), credentialController.listCredentials);
router.get('/:id', requireRole(ROLES.ADMIN, ROLES.ISSUER, ROLES.HOLDER), credentialController.getCredential);
router.get('/:id/status', requireRole(ROLES.ADMIN, ROLES.ISSUER, ROLES.HOLDER), credentialController.getCredentialStatus);
router.get('/:id/download', requirePermission(PERMISSIONS.CREDENTIALS_DOWNLOAD_AUTHORIZED), credentialController.downloadCredentialPdf);
router.post(
  '/:id/retry-delivery',
  requirePermission(PERMISSIONS.CREDENTIALS_MANAGE_OWN_ISSUED),
  credentialController.retryDelivery
);
router.post(
  '/:id/revoke',
  requirePermission(PERMISSIONS.CREDENTIALS_REVOKE),
  validateRequest(revokeCredentialSchema),
  credentialController.revokeCredential
);

module.exports = router;
