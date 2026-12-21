class AppError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Invalid request', details = [], code = 'INVALID_REQUEST') {
    super(400, code, message, details);
  }
}

class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required', code = 'AUTHENTICATION_REQUIRED') {
    super(401, code, message);
  }
}

class ForbiddenError extends AppError {
  constructor(message = 'Permission denied', code = 'PERMISSION_DENIED') {
    super(403, code, message);
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found', code = 'RESOURCE_NOT_FOUND') {
    super(404, code, message);
  }
}

class ConflictError extends AppError {
  constructor(message = 'Resource conflict or duplicate record', code = 'RESOURCE_CONFLICT') {
    super(409, code, message);
  }
}

class ServiceUnavailableError extends AppError {
  constructor(message = 'Verification infrastructure is currently unavailable', code = 'SERVICE_UNAVAILABLE', details = []) {
    super(503, code, message, details);
  }
}

module.exports = {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  ServiceUnavailableError,
};
