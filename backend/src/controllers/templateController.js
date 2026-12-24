const { env } = require('../config/env');
const { sendSuccess } = require('../utils/response');
const { NotFoundError, BadRequestError, ForbiddenError, ConflictError } = require('../utils/errors');
const { parsePagination } = require('../utils/pagination');
const templateRepo = require('../repositories/templateRepository');
const userRepo = require('../repositories/userRepository');
const auditRepo = require('../repositories/auditRepository');
const pdfService = require('../services/credentials/pdfService');

async function listTemplates(req, res, next) {
  try {
    const { search = '', status = '' } = req.query;
    const { page, limit } = parsePagination(req.query.page, req.query.limit, 20, 50);
    const data = await templateRepo.listTemplates({
      institutionId: req.user.institutionId,
      search,
      status,
      page,
      limit,
    });
    return sendSuccess(res, 200, 'Certificate templates retrieved successfully.', data);
  } catch (err) {
    return next(err);
  }
}

async function getTemplate(req, res, next) {
  try {
    const template = await templateRepo.findTemplateById(req.params.id);
    if (!template) throw new NotFoundError('Certificate template not found.');
    if (req.user.institutionId && template.institution_id !== req.user.institutionId) {
      throw new ForbiddenError('Template belongs to another institution.');
    }
    return sendSuccess(res, 200, 'Certificate template retrieved.', { template });
  } catch (err) {
    return next(err);
  }
}

async function createTemplate(req, res, next) {
  try {
    let institutionId = req.user.institutionId;
    if (!institutionId) {
      const primary = await userRepo.getPrimaryInstitution();
      institutionId = primary?.id;
    }
    if (!institutionId) {
      throw new BadRequestError('Issuer account must belong to an institution before creating templates.');
    }

    const template = await templateRepo.createTemplate({
      institutionId,
      createdBy: req.user.id,
      templateName: req.body.templateName,
      description: req.body.description,
      templateConfiguration: req.body.templateConfiguration,
      status: req.body.status || 'ACTIVE',
    });

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'TEMPLATE_CREATED',
      resourceType: 'TEMPLATE',
      resourceId: template.id,
      result: 'SUCCESS',
      metadata: { templateName: template.template_name },
    });

    return sendSuccess(res, 201, 'Certificate template created successfully.', { template });
  } catch (err) {
    return next(err);
  }
}

async function updateTemplate(req, res, next) {
  try {
    const existing = await templateRepo.findTemplateById(req.params.id);
    if (!existing) throw new NotFoundError('Certificate template not found.');
    if (req.user.institutionId && existing.institution_id !== req.user.institutionId) {
      throw new ForbiddenError('You cannot modify templates belonging to another institution.');
    }

    const updated = await templateRepo.updateTemplate(existing.id, req.body);

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'TEMPLATE_UPDATED',
      resourceType: 'TEMPLATE',
      resourceId: updated.id,
      result: 'SUCCESS',
      metadata: { newVersion: updated.version },
    });

    return sendSuccess(res, 200, 'Certificate template updated (new version created; issued credentials unchanged).', {
      template: updated,
    });
  } catch (err) {
    return next(err);
  }
}

async function duplicateTemplate(req, res, next) {
  try {
    const existing = await templateRepo.findTemplateById(req.params.id);
    if (!existing) throw new NotFoundError('Certificate template not found.');
    if (req.user.institutionId && existing.institution_id !== req.user.institutionId) {
      throw new ForbiddenError('You cannot duplicate templates from another institution.');
    }

    const duplicated = await templateRepo.duplicateTemplate(existing.id, req.user.id);
    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'TEMPLATE_DUPLICATED',
      resourceType: 'TEMPLATE',
      resourceId: duplicated.id,
      result: 'SUCCESS',
      metadata: { sourceTemplateId: existing.id },
    });

    return sendSuccess(res, 201, 'Certificate template duplicated successfully.', { template: duplicated });
  } catch (err) {
    return next(err);
  }
}

async function archiveTemplate(req, res, next) {
  try {
    const existing = await templateRepo.findTemplateById(req.params.id);
    if (!existing) throw new NotFoundError('Certificate template not found.');
    if (req.user.institutionId && existing.institution_id !== req.user.institutionId) {
      throw new ForbiddenError('You cannot archive templates from another institution.');
    }

    const archived = await templateRepo.archiveTemplate(existing.id);
    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'TEMPLATE_ARCHIVED',
      resourceType: 'TEMPLATE',
      resourceId: archived.id,
      result: 'SUCCESS',
    });

    return sendSuccess(res, 200, 'Certificate template archived successfully.', { template: archived });
  } catch (err) {
    return next(err);
  }
}

async function deleteTemplate(req, res, next) {
  try {
    const existing = await templateRepo.findTemplateById(req.params.id);
    if (!existing) throw new NotFoundError('Certificate template not found.');
    if (req.user.institutionId && existing.institution_id !== req.user.institutionId) {
      throw new ForbiddenError('You cannot delete templates from another institution.');
    }

<<<<<<< HEAD
    const deleted = await templateRepo.deleteTemplate(existing.id);
    if (!deleted) throw new NotFoundError('Certificate template not found.');

    await auditRepo.logEvent({
      userId: req.user.id,
      action: deleted.deletedMode === 'HARD' ? 'TEMPLATE_DELETED' : 'TEMPLATE_ARCHIVED',
      resourceType: 'TEMPLATE',
      resourceId: deleted.id,
      result: 'SUCCESS',
      metadata: { templateName: deleted.template_name, deletedMode: deleted.deletedMode },
    });

    return sendSuccess(res, 200, 'Certificate template deleted successfully.', { template: deleted });
=======
    const usageCount = await templateRepo.countCredentialsUsingTemplate(existing.id);
    if (usageCount > 0) {
      throw new ConflictError(
        `Template cannot be deleted because ${usageCount} issued credential(s) reference it. Archive it instead.`,
        'TEMPLATE_IN_USE'
      );
    }

    const deleted = await templateRepo.deleteUnusedTemplate(existing.id);
    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'TEMPLATE_DELETED',
      resourceType: 'TEMPLATE',
      resourceId: existing.id,
      result: 'SUCCESS',
      metadata: { templateName: deleted?.template_name || existing.template_name },
    });

    return sendSuccess(res, 200, 'Unused certificate template deleted successfully.', { deleted });
  } catch (err) {
    return next(err);
  }
}

async function previewTemplatePdf(req, res, next) {
  try {
    const template = await templateRepo.findTemplateById(req.params.id);
    if (!template) throw new NotFoundError('Certificate template not found.');
    if (req.user.institutionId && template.institution_id !== req.user.institutionId) {
      throw new ForbiddenError('Template belongs to another institution.');
    }

    const institution = await userRepo.getInstitutionById(template.institution_id);
    const cfg = template.template_configuration || {};
    const sample = req.body || {};

    const previewCredential = {
      credential_identifier: 'PC-PREVIEW-DRAFT',
      pc_number: sample.pcNumber || 'PREVIEW',
      barcode_value: 'PC-PREVIEW-DRAFT',
      credential_hash: 'preview_not_issued_yet',
      issued_at: sample.issueDate ? new Date(sample.issueDate) : new Date(),
      medium_of_instruction: sample.mediumOfInstruction || 'English',
      institution_name: institution?.institution_name || template.institution_name,
      institution_address: institution?.address || '',
      pincode: institution?.pincode || '',
      autonomous_status: institution?.autonomous_status || '(AUTONOMOUS)',
      accreditation_info: institution?.accreditation_info || '',
      affiliated_university: institution?.affiliated_university || '',
      logo_reference: institution?.logo_reference || '',
      emblem_reference: institution?.emblem_reference || '',
      controller_signature_reference: institution?.controller_signature_reference || '',
      principal_signature_reference: institution?.principal_signature_reference || '',
      official_seal_left_reference: institution?.official_seal_left_reference || '',
      official_seal_right_reference: institution?.official_seal_right_reference || '',
      template_snapshot: {
        ...cfg,
        institutionName: cfg.institutionName || institution?.institution_name || '',
        autonomousStatus: cfg.autonomousStatus ?? institution?.autonomous_status ?? '(AUTONOMOUS)',
        accreditationInfo: cfg.accreditationInfo || institution?.accreditation_info || '',
        affiliatedUniversity: cfg.affiliatedUniversity || institution?.affiliated_university || '',
        institutionAddress: cfg.institutionAddress || institution?.address || '',
        pincode: cfg.pincode || institution?.pincode || '',
      },
      credential_claims: {
        ...sample,
        institutionName: institution?.institution_name || cfg.institutionName || template.institution_name,
        aadhaarMasked: sample.aadhaarMasked ? pdfService.maskAadhaar(sample.aadhaarMasked) : '',
      },
    };

    const verificationUrl = `${env.frontendUrl.replace(/\/+$/, '')}/verify/deep-link?id=PC-PREVIEW-DRAFT`;
    const pdfBuffer = await pdfService.generateCertificatePdfBuffer(previewCredential, verificationUrl, { isPreview: true });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline; filename="certificate-preview.pdf"');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(pdfBuffer);
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  duplicateTemplate,
  archiveTemplate,
  deleteTemplate,
<<<<<<< HEAD
=======
  previewTemplatePdf,
>>>>>>> f17966594a423e06986ea9ae3dd8f9d7cbe4bdc5
};
