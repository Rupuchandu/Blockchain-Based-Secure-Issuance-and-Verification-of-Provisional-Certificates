const { env } = require('../config/env');
const { AppError } = require('../utils/errors');
const { sendError } = require('../utils/response');

function notFoundHandler(req, res) {
  return sendError(res, 404, 'ROUTE_NOT_FOUND', `Endpoint ${req.method} ${req.originalUrl} not found.`);
}

function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  // Handle PostgreSQL constraint and connectivity errors cleanly without leaking internal SQL
  if (err && err.code) {
    if (err.code === '23505') {
      return sendError(res, 409, 'DUPLICATE_RESOURCE', 'A record with the provided unique identifier already exists.');
    }
    if (err.code === '23503') {
      return sendError(res, 400, 'FOREIGN_KEY_VIOLATION', 'Referenced record does not exist.');
    }
    if (err.code === '23514') {
      return sendError(res, 400, 'VALIDATION_ERROR', 'One or more provided values violate database constraints.');
    }
    if (err.code === '22P02') {
      return sendError(res, 400, 'INVALID_IDENTIFIER', 'Invalid identifier format.');
    }
    if (err.code === '22007' || err.code === '22008') {
      return sendError(res, 400, 'INVALID_DATE', 'Invalid date or timestamp format.');
    }
    if (['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', '57P03', '08001', '08006', '3D000'].includes(err.code)) {
      return sendError(res, 503, 'DATABASE_UNAVAILABLE', 'PostgreSQL database service is currently unavailable.');
    }
  }

  if (env.nodeEnv !== 'production') {
    console.error('Unhandled error:', err);
  } else {
    console.error('Unhandled server error:', err?.message || 'Unknown error');
  }

  return sendError(res, 500, 'INTERNAL_SERVER_ERROR', 'An unexpected internal error occurred.');
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
