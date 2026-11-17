const jwt = require('jsonwebtoken');
const Therapist = require('../models/Therapist');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { sendError } = require('../utils/apiResponse');

/**
 * Protect middleware:
 * Validates the JWT Bearer token from the Authorization header,
 * extracts the user payload, verifies the user exists in database,
 * and attaches req.user.
 */
const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return sendError(res, { statusCode: 401, message: 'No token provided' });
  }

  const token = header.split(' ')[1];
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_jwt_key_unfazed_12345');
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return sendError(res, { statusCode: 401, message: 'Token has expired' });
    }
    return sendError(res, { statusCode: 401, message: 'Invalid or malformed token' });
  }

  // Look up user in Therapist model or User model
  let user = await Therapist.findById(decoded.id);
  if (!user) {
    user = await User.findById(decoded.id);
  }

  if (!user || !user.isActive) {
    return sendError(res, { statusCode: 401, message: 'User not found or account deactivated' });
  }

  req.user = user;
  next();
});

/**
 * Role-check middleware (authorizeRoles):
 * Verifies that the authenticated user has one of the allowed roles.
 * Usage: router.get('/therapist-only', protect, authorizeRoles('therapist'), handler);
 */
const authorizeRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return sendError(res, {
      statusCode: 403,
      message: `Role '${req.user?.role || 'unknown'}' is not authorized to access this resource`,
    });
  }
  next();
};

module.exports = {
  protect,
  authorizeRoles,
  authorise: authorizeRoles, // Alias for backwards-compatibility
};
