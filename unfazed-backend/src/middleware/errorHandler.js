/**
 * errorHandler.js – Centralised Express error-handling middleware.
 */
const { sendError } = require('../utils/apiResponse');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error(`[ERROR] ${req.method} ${req.path}:`, err);

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return sendError(res, { statusCode: 422, message: 'Validation failed', errors });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'field';
    return sendError(res, { statusCode: 409, message: `Duplicate value for ${field}` });
  }

  if (err.name === 'JsonWebTokenError') {
    return sendError(res, { statusCode: 401, message: 'Invalid token' });
  }
  if (err.name === 'TokenExpiredError') {
    return sendError(res, { statusCode: 401, message: 'Token expired' });
  }
  if (err.message && err.message.startsWith('CORS:')) {
    return sendError(res, { statusCode: 403, message: err.message });
  }

  const statusCode = err.statusCode || err.status || 500;
  return sendError(res, { statusCode, message: err.message || 'Internal server error' });
};

module.exports = errorHandler;
