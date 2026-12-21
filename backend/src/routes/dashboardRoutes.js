const express = require('express');
const { ROLES } = require('../config/permissions');
const { authenticateSession, requireRole } = require('../middleware/authMiddleware');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.use(authenticateSession);

router.get('/admin', requireRole(ROLES.ADMIN), dashboardController.getAdminDashboard);
router.get('/issuer', requireRole(ROLES.ISSUER), dashboardController.getIssuerDashboard);
router.get('/holder', requireRole(ROLES.HOLDER), dashboardController.getHolderDashboard);
router.get('/verifier', requireRole(ROLES.VERIFIER), dashboardController.getVerifierDashboard);

module.exports = router;
