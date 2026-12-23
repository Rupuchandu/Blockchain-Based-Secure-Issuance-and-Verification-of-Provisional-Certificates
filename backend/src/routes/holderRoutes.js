const express = require('express');
const { ROLES } = require('../config/permissions');
const { authenticateSession, requireRole, validateRequest } = require('../middleware/authMiddleware');
const { createShareSchema } = require('../validators/schemas');
const holderController = require('../controllers/holderController');

const router = express.Router();

router.use(authenticateSession, requireRole(ROLES.HOLDER));

router.get('/credentials', holderController.listMyCredentials);
router.get('/credentials/:id', holderController.getMyCredential);
router.delete('/credentials/:id', holderController.deleteMyCredential);
router.post('/credentials/:id/share', validateRequest(createShareSchema), holderController.shareCredential);
router.get('/shares', holderController.listMyShares);
router.delete('/shares/:id', holderController.revokeShare);

module.exports = router;
