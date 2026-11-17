const rateLimit = require('express-rate-limit');
const { sendError } = require('../utils/apiResponse');

/**
 * Rate limiter for sensitive authentication endpoints (login, register).
 * Prevents brute force and denial of service attacks.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    return sendError(res, {
      statusCode: 429,
      message: 'Too many authentication attempts from this IP. Please try again after 15 minutes.',
    });
  },
  skip: () => process.env.NODE_ENV === 'test', // Skip rate limiting during automated tests
});

module.exports = { authLimiter };
