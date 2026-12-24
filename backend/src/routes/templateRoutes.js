const express = require('express');
const { PERMISSIONS } = require('../config/permissions');
const { authenticateSession, requirePermission, validateRequest } = require('../middleware/authMiddleware');
const { createTemplateSchema, updateTemplateSchema, previewTemplateSchema } = require('../validators/schemas');
const templateController = require('../controllers/templateController');
const templateAssetController = require('../controllers/templateAssetController');

const router = express.Router();

router.use(authenticateSession, requirePermission(PERMISSIONS.TEMPLATES_MANAGE));

router.get('/', templateController.listTemplates);
router.post('/', validateRequest(createTemplateSchema), templateController.createTemplate);
router.post(
  '/assets',
  express.raw({ type: ['image/png', 'image/jpeg'], limit: '2mb' }),
  templateAssetController.uploadTemplateAsset
);
router.get('/:id', templateController.getTemplate);
router.put('/:id', validateRequest(updateTemplateSchema), templateController.updateTemplate);
router.post('/:id/duplicate', templateController.duplicateTemplate);
router.patch('/:id/archive', templateController.archiveTemplate);
<<<<<<< HEAD
=======
router.post('/:id/preview', validateRequest(previewTemplateSchema), templateController.previewTemplatePdf);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
router.delete('/:id', templateController.deleteTemplate);

module.exports = router;
