const express = require('express');
const { ROLES, PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requireRole, requirePermission } = require('../middleware/authMiddleware');
const blockchainController = require('../controllers/blockchainController');

const router = express.Router();

router.use(authenticateSession);

router.get('/status', requireRole(ROLES.ADMIN, ROLES.ISSUER, ROLES.VERIFIER), blockchainController.getStatus);
router.get('/records', requirePermission(PERMISSIONS.BLOCKCHAIN_MONITOR), blockchainController.listRecords);
router.get('/records/:id', requirePermission(PERMISSIONS.BLOCKCHAIN_MONITOR), blockchainController.getRecord);
router.delete('/records/:id', requirePermission(PERMISSIONS.BLOCKCHAIN_MONITOR), blockchainController.deleteRecord);

module.exports = router;
