/**
 * auth.js – JWT verification + role-based access control.
 * Uses real User DB lookup (replaces stub from Module 0).
 */
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { sendError } = require('../utils/apiResponse');

const protect = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return sendError(res, { statusCode: 401, message: 'No token provided' });
  }
  const token = header.split(' ')[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET);

  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) {
    return sendError(res, { statusCode: 401, message: 'User not found or inactive' });
  }
  req.user = { id: user._id.toString(), role: user.role };
  next();
});

const authorise = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user?.role)) {
    return sendError(res, {
      statusCode: 403,
      message: `Role '${req.user?.role}' is not authorised for this resource`,
    });
  }
  next();
};

module.exports = { protect, authorise };
