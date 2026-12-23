const { env } = require('../config/env');
const { sendSuccess } = require('../utils/response');
const { NotFoundError, ForbiddenError } = require('../utils/errors');
const { parsePagination } = require('../utils/pagination');
const credentialRepo = require('../repositories/credentialRepository');
const credentialService = require('../services/credentials/credentialService');
const pdfService = require('../services/credentials/pdfService');
const auditRepo = require('../repositories/auditRepository');

async function issueCredential(req, res, next) {
  try {
    const result = await credentialService.issueCredential(req.body, req.user);
    return sendSuccess(
      res,
      result.idempotentReplay ? 200 : 201,
      result.idempotentReplay ? 'Existing issued credential returned (idempotent).' : 'Provisional certificate issued successfully.',
      result
    );
  } catch (err) {
    return next(err);
  }
}

async function listCredentials(req, res, next) {
  try {
    const {
      status = '',
      deliveryStatus = '',
      search = '',
      sortBy = 'created_at',
      sortDir = 'desc',
    } = req.query;
    const { page, limit } = parsePagination(req.query.page, req.query.limit, 10, 50);
    const filters = {
      status,
      deliveryStatus,
      search,
      page,
      limit,
      sortBy,
      sortDir,
    };

    if (req.user.role === 'ISSUER') {
      filters.issuerId = req.user.id;
    } else if (req.user.role === 'HOLDER') {
      filters.holderId = req.user.id;
      filters.excludeRevoked = true;
    } else if (req.user.role === 'ADMIN') {
      filters.excludeRevoked = true;
    }

    const data = await credentialRepo.listCredentials(filters);
    return sendSuccess(res, 200, 'Credentials retrieved successfully.', data);
  } catch (err) {
    return next(err);
  }
}

function authorizeCredentialRead(credential, user) {
  if (!credential) {
    throw new NotFoundError('Credential not found.');
  }
  if (user.role === 'ADMIN') {
    if (credential.credential_status === 'REVOKED') {
      throw new NotFoundError('This certificate has been revoked and removed from monitoring.');
    }
    return;
  }
  if (user.role === 'ISSUER' && credential.issuer_id === user.id) return;
  if (user.role === 'HOLDER' && credential.holder_id === user.id) {
    if (credential.credential_status === 'REVOKED') {
      throw new NotFoundError('This certificate has been revoked and removed from your wallet.');
    }
    return;
  }
  throw new ForbiddenError('You are not authorized to access this credential.');
}

async function getCredential(req, res, next) {
  try {
    const credential = await credentialRepo.findCredentialById(req.params.id);
    authorizeCredentialRead(credential, req.user);
    return sendSuccess(res, 200, 'Credential details retrieved.', { credential });
  } catch (err) {
    return next(err);
  }
}

async function getCredentialStatus(req, res, next) {
  try {
    const credential = await credentialRepo.findCredentialById(req.params.id);
    authorizeCredentialRead(credential, req.user);
    return sendSuccess(res, 200, 'Credential status retrieved.', {
      id: credential.id,
      credentialIdentifier: credential.credential_identifier,
      credentialStatus: credential.credential_status,
      deliveryStatus: credential.delivery_status,
      issuedAt: credential.issued_at,
      expiresAt: credential.expires_at,
    });
  } catch (err) {
    return next(err);
  }
}

async function downloadCredentialPdf(req, res, next) {
  try {
    const credential = await credentialRepo.findCredentialById(req.params.id);
    authorizeCredentialRead(credential, req.user);

    const verificationUrl = `${env.frontendUrl.replace(/\/+$/, '')}/verify/deep-link?id=${encodeURIComponent(credential.credential_identifier)}`;
    let pdfBuffer = pdfService.readCertificatePdfFile(credential.pdf_storage_reference);

    // If stored PDF exists, verify its SHA-256 matches the immutable database digest
    if (pdfBuffer && credential.pdf_sha256_hash) {
      const crypto = require('crypto');
      const currentHash = crypto.createHash('sha256').update(pdfBuffer).digest('hex');
      if (currentHash !== credential.pdf_sha256_hash) {
        pdfBuffer = null;
      }
    }

    if (!pdfBuffer) {
      pdfBuffer = await pdfService.generateCertificatePdfBuffer(credential, verificationUrl);
    }

    await auditRepo.logEvent({
      userId: req.user.id,
      action: 'CREDENTIAL_PDF_DOWNLOADED',
      resourceType: 'CREDENTIAL',
      resourceId: credential.id,
      result: 'SUCCESS',
    });

    const disposition = req.query.inline === '1' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${disposition}; filename="${credential.credential_identifier}.pdf"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

async function retryDelivery(req, res, next) {
  try {
    const credential = await credentialService.retryCredentialDelivery(req.params.id, req.user);
    return sendSuccess(res, 200, 'Credential delivery retried successfully.', { credential });
  } catch (err) {
    return next(err);
  }
}

async function revokeCredential(req, res, next) {
  try {
    const credential = await credentialService.revokeCredential(req.params.id, req.body?.reason, req.user);
    return sendSuccess(res, 200, 'Credential revoked successfully.', { credential });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  issueCredential,
  listCredentials,
  getCredential,
  getCredentialStatus,
  downloadCredentialPdf,
  retryDelivery,
  revokeCredential,
};
