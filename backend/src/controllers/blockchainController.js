const { sendSuccess } = require('../utils/response');
const { NotFoundError } = require('../utils/errors');
const credentialRepo = require('../repositories/credentialRepository');
const idsService = require('../services/blockchain/idsService');

async function getStatus(req, res, next) {
  try {
    const [status, latestRecord] = await Promise.all([
      idsService.getNetworkStatus(),
      credentialRepo.getLatestBlockchainRecord(),
    ]);
    return sendSuccess(res, 200, 'Blockchain status retrieved.', {
      ...status,
      latestLedgerOperation: latestRecord || null,
    });
  } catch (err) {
    return next(err);
  }
}

async function listRecords(req, res, next) {
  try {
    const { operationType = '', operationStatus = '', page = 1, limit = 20 } = req.query;
    const data = await credentialRepo.listBlockchainRecords({
      operationType,
      operationStatus,
      page: Math.max(1, Number(page)),
      limit: Math.min(50, Math.max(1, Number(limit))),
    });
    return sendSuccess(res, 200, 'Blockchain records retrieved.', data);
  } catch (err) {
    return next(err);
  }
}

async function getRecord(req, res, next) {
  try {
    const record = await credentialRepo.findBlockchainRecordById(req.params.id);
    if (!record) throw new NotFoundError('Blockchain record not found.');
    return sendSuccess(res, 200, 'Blockchain record retrieved.', { record });
  } catch (err) {
    return next(err);
  }
}

async function deleteRecord(req, res, next) {
  try {
    const deleted = await credentialRepo.deleteBlockchainRecord(req.params.id);
    if (!deleted) throw new NotFoundError('Blockchain record not found.');
    return sendSuccess(res, 200, 'Ledger record deleted successfully.', { id: deleted.id });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getStatus,
  listRecords,
  getRecord,
  deleteRecord,
};
