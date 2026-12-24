const { sendSuccess } = require('../utils/response');
const { NotFoundError, ForbiddenError } = require('../utils/errors');
const { parsePagination } = require('../utils/pagination');
const verificationService = require('../services/verification/verificationService');
const verificationRepo = require('../repositories/verificationRepository');

async function verifyQr(req, res, next) {
  try {
    const result = await verificationService.verifyByQr({
      qrPayload: req.body.qrPayload,
      verifierId: req.user.id,
    });
    const statusCode = result.verificationStatus === 'VERIFICATION_UNAVAILABLE' ? 503 : 200;
    return sendSuccess(res, statusCode, 'QR verification processed.', result);
  } catch (err) {
    return next(err);
  }
}

async function verifyLink(req, res, next) {
  try {
    const result = await verificationService.verifyBySharingToken({
      token: req.body.token,
      verifierId: req.user.id,
      verificationMethod: 'DEEP_LINK',
    });
    const statusCode = result.verificationStatus === 'VERIFICATION_UNAVAILABLE' ? 503 : 200;
    return sendSuccess(res, statusCode, 'Deep link verification processed.', result);
  } catch (err) {
    return next(err);
  }
}

async function verifyPresentation(req, res, next) {
  try {
    const result = await verificationService.verifyByPresentation({
      credentialIdentifier: req.body.credentialIdentifier,
      presentedProof: req.body.presentedProof,
      claimsOverride: req.body.claimsOverride,
      verifierId: req.user.id,
    });
    const statusCode = result.verificationStatus === 'VERIFICATION_UNAVAILABLE' ? 503 : 200;
    return sendSuccess(res, statusCode, 'Credential presentation verification processed.', result);
  } catch (err) {
    return next(err);
  }
}

async function createWalletProofRequest(req, res, next) {
  try {
    const result = await verificationService.createIdsWalletProofRequest({
      credentialIdentifier: req.body.credentialIdentifier,
      verifierId: req.user.id,
    });
    return sendSuccess(res, 201, 'e-IDStack wallet proof request created.', result);
  } catch (err) {
    return next(err);
  }
}

async function pollWalletProofRequest(req, res, next) {
  try {
    const result = await verificationService.pollIdsWalletProofRequest({
      requestId: req.params.id,
      verifierId: req.user.id,
      isAdmin: req.user.role === 'ADMIN',
    });
    return sendSuccess(res, 200, 'e-IDStack proof request status retrieved.', result);
  } catch (err) {
    return next(err);
  }
}

async function getVerificationHistory(req, res, next) {
  try {
    const { status = '', method = '', search = '' } = req.query;
    const { page, limit } = parsePagination(req.query.page, req.query.limit, 15, 50);
    const data = await verificationRepo.listVerificationLogs({
      verifierId: req.user.id,
      status,
      method,
      search,
      page,
      limit,
    });
    return sendSuccess(res, 200, 'Verification history retrieved.', data);
  } catch (err) {
    return next(err);
  }
}

async function getVerificationDetail(req, res, next) {
  try {
    const record = await verificationRepo.findVerificationById(req.params.id);
    if (!record) throw new NotFoundError('Verification record not found.');
    if (req.user.role !== 'ADMIN' && record.verifier_id !== req.user.id) {
      throw new ForbiddenError('You can only view your own verification records.');
    }
    return sendSuccess(res, 200, 'Verification detail retrieved.', { verification: record });
  } catch (err) {
    return next(err);
  }
}

async function deleteVerificationHistory(req, res, next) {
  try {
    const deleted = await verificationRepo.deleteVerificationForVerifier(req.params.id, req.user.id);
    if (!deleted) throw new NotFoundError('Verification record not found.');
    return sendSuccess(res, 200, 'Verification history entry deleted successfully.', { id: deleted.id });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  verifyQr,
  verifyLink,
  verifyPresentation,
  createWalletProofRequest,
  pollWalletProofRequest,
  getVerificationHistory,
  deleteVerificationHistory,
  getVerificationDetail,
};
