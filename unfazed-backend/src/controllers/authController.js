/**
 * authController.js – Handles user registration, login, and /me.
 * All handlers wrapped with asyncHandler; errors forwarded to errorHandler.
 */
const User = require('../models/User');
const TherapistProfile = require('../models/TherapistProfile');
const generateToken = require('../utils/generateToken');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { slugify, uniqueSlug } = require('../utils/slugify');

// ── POST /api/auth/register ────────────────────────────────────────────────
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    return sendError(res, { statusCode: 409, message: 'Email already registered' });
  }

  const user = await User.create({ name, email, password, role, phone });

  // Create therapist profile automatically on register
  if (role === 'therapist') {
    const base = slugify(name);
    const slug = await uniqueSlug(base, TherapistProfile);
    await TherapistProfile.create({ user: user._id, slug });
  }

  const token = generateToken({ id: user._id, role: user.role });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Registration successful',
    data: { user, token },
  });
});

// ── POST /api/auth/login ───────────────────────────────────────────────────
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.comparePassword(password))) {
    return sendError(res, { statusCode: 401, message: 'Invalid email or password' });
  }

  if (!user.isActive) {
    return sendError(res, { statusCode: 403, message: 'Account deactivated. Contact support.' });
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  const token = generateToken({ id: user._id, role: user.role });

  return sendSuccess(res, {
    message: 'Login successful',
    data: { user, token },
  });
});

// ── GET /api/auth/me ───────────────────────────────────────────────────────
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return sendError(res, { statusCode: 404, message: 'User not found' });
  return sendSuccess(res, { message: 'User fetched', data: { user } });
});

// ── PATCH /api/auth/change-password ───────────────────────────────────────
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user.id).select('+password');
  if (!user) return sendError(res, { statusCode: 404, message: 'User not found' });

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) return sendError(res, { statusCode: 401, message: 'Current password is incorrect' });

  user.password = newPassword;
  await user.save();

  return sendSuccess(res, { message: 'Password changed successfully' });
});

module.exports = { register, login, getMe, changePassword };
