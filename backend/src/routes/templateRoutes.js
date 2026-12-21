const express = require('express');
const { PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requirePermission, validateRequest } = require('../middleware/authMiddleware');
const { createTemplateSchema, updateTemplateSchema, previewTemplateSchema } = require('../validators/schemas');
const templateController = require('../controllers/templateController');

const router = express.Router();

router.use(authenticateSession, requirePermission(PERMISSIONS.TEMPLATES_MANAGE));

router.get('/', templateController.listTemplates);
router.post('/', validateRequest(createTemplateSchema), templateController.createTemplate);
router.get('/:id', templateController.getTemplate);
router.put('/:id', validateRequest(updateTemplateSchema), templateController.updateTemplate);
router.post('/:id/duplicate', templateController.duplicateTemplate);
router.patch('/:id/archive', templateController.archiveTemplate);
router.post('/:id/preview', validateRequest(previewTemplateSchema), templateController.previewTemplatePdf);
router.delete('/:id', templateController.deleteTemplate);

module.exports = router;
