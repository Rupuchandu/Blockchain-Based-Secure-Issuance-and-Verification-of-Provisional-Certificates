const express = require('express');
const { PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requirePermission, validateRequest } = require('../middleware/authMiddleware');
const { createTemplateSchema, updateTemplateSchema } = require('../validators/schemas');
const templateController = require('../controllers/templateController');

const router = express.Router();

router.use(authenticateSession, requirePermission(PERMISSIONS.TEMPLATES_MANAGE));

router.get('/', templateController.listTemplates);
router.post('/', validateRequest(createTemplateSchema), templateController.createTemplate);
router.get('/:id', templateController.getTemplate);
router.put('/:id', validateRequest(updateTemplateSchema), templateController.updateTemplate);
router.post('/:id/duplicate', templateController.duplicateTemplate);
router.patch('/:id/archive', templateController.archiveTemplate);

module.exports = router;
