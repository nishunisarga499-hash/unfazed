const Therapist = require('../models/Therapist');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { slugify, isValidSlug, generateUniqueSlug } = require('../utils/slugify');

/**
 * POST /api/auth/register
 * Registers a new therapist (or client) and issues a JWT token.
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role = 'therapist', phone, city, slug: customSlug } = req.body;

  // Check if email already registered across Therapist or User
  const [existingTherapist, existingUser] = await Promise.all([
    Therapist.findOne({ email }),
    User.findOne({ email }),
  ]);

  if (existingTherapist || existingUser) {
    return sendError(res, { statusCode: 409, message: 'Email is already registered' });
  }

  let user;

  if (role === 'therapist') {
    // Generate or validate slug
    let finalSlug;
    if (customSlug) {
      const sanitized = slugify(customSlug);
      if (!isValidSlug(sanitized)) {
        return sendError(res, {
          statusCode: 422,
          message: 'Custom slug is invalid. Must be 3-50 lowercase alphanumeric characters and hyphens.',
        });
      }
      const slugTaken = await Therapist.findOne({ slug: sanitized });
      if (slugTaken) {
        return sendError(res, { statusCode: 409, message: 'This personalized URL slug is already taken' });
      }
      finalSlug = sanitized;
    } else {
      finalSlug = await generateUniqueSlug(name, Therapist);
    }

    user = await Therapist.create({
      name,
      email,
      password,
      role: 'therapist',
      slug: finalSlug,
      phone: phone || '',
      city: city || '',
    });
  } else {
    // Client registration
    user = await User.create({
      name,
      email,
      password,
      role: 'client',
      phone: phone || '',
    });
  }

  const token = generateToken({ id: user._id, role: user.role });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Registration successful',
    data: {
      user,
      token,
    },
  });
});

/**
 * POST /api/auth/login
 * Authenticates user credentials and returns a JWT token.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return sendError(res, { statusCode: 400, message: 'Please provide both email and password' });
  }

  // Check Therapist collection first, then User collection
  let user = await Therapist.findOne({ email }).select('+password');
  if (!user) {
    user = await User.findOne({ email }).select('+password');
  }

  if (!user || !(await user.comparePassword(password))) {
    return sendError(res, { statusCode: 401, message: 'Invalid email or password' });
  }

  if (!user.isActive) {
    return sendError(res, {
      statusCode: 403,
      message: 'Your account has been deactivated. Please contact support.',
    });
  }

  user.lastLogin = new Date();
  await user.save({ validateBeforeSave: false });

  const token = generateToken({ id: user._id, role: user.role });

  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      user,
      token,
    },
  });
});

/**
 * GET /api/auth/me
 * Returns current authenticated user profile.
 */
const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    message: 'User profile fetched successfully',
    data: {
      user: req.user,
    },
  });
});

module.exports = {
  register,
  login,
  getMe,
};
