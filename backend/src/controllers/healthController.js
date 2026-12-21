const { checkDatabaseHealth } = require('../config/db');
const { env } = require('../config/env');
const { sendSuccess, sendError } = require('../utils/response');
const idsService = require('../services/blockchain/idsService');

async function getHealth(req, res) {
  return sendSuccess(res, 200, 'CertVerify API is running.', {
    service: 'certverify-api',
    environment: env.nodeEnv,
    integrationMode: env.credentialIntegrationMode,
    timestamp: new Date().toISOString(),
  });
}

async function getReadiness(req, res) {
  const [db, network] = await Promise.all([
    checkDatabaseHealth(),
    idsService.getNetworkStatus(),
  ]);

  const ready = db.available && (env.credentialIntegrationMode === 'development_mock' || network.connected);
  if (!db.available) {
    return sendError(res, 503, 'DATABASE_UNAVAILABLE', 'Database connection check failed.', [
      { database: db, blockchain: network },
    ]);
  }

  return sendSuccess(res, ready ? 200 : 503, ready ? 'System is ready.' : 'System is partially ready.', {
    ready,
    database: db,
    blockchain: network,
    timestamp: new Date().toISOString(),
  });
}

module.exports = {
  getHealth,
  getReadiness,
};
