const Therapist = require('../models/Therapist');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { slugify, isValidSlug } = require('../utils/slugify');

/**
 * GET /api/therapists/me
 * Retrieves the full profile of the authenticated therapist.
 */
const getMyProfile = asyncHandler(async (req, res) => {
  const therapist = await Therapist.findById(req.user._id);
  if (!therapist) {
    return sendError(res, { statusCode: 404, message: 'Therapist profile not found' });
  }

  return sendSuccess(res, {
    message: 'Therapist profile retrieved',
    data: {
      therapist,
    },
  });
});

/**
 * PUT /api/therapists/me
 * Updates the authenticated therapist's profile, services, and URL slug.
 */
const updateMyProfile = asyncHandler(async (req, res) => {
  const therapist = await Therapist.findById(req.user._id);
  if (!therapist) {
    return sendError(res, { statusCode: 404, message: 'Therapist profile not found' });
  }

  const {
    name,
    bio,
    specialization,
    languages,
    services,
    profilePhoto,
    phone,
    city,
    slug: newSlug,
  } = req.body;

  // Handle slug change with validation and uniqueness check
  if (newSlug && newSlug !== therapist.slug) {
    const formattedSlug = slugify(newSlug);
    if (!isValidSlug(formattedSlug)) {
      return sendError(res, {
        statusCode: 422,
        message: 'Invalid slug. Must be 3-50 lowercase alphanumeric characters and hyphens.',
      });
    }

    const slugExists = await Therapist.findOne({
      slug: formattedSlug,
      _id: { $ne: therapist._id },
    });

    if (slugExists) {
      return sendError(res, {
        statusCode: 409,
        message: 'This personalized URL slug is already in use by another therapist.',
      });
    }

    therapist.slug = formattedSlug;
  }

  if (name !== undefined) therapist.name = name;
  if (bio !== undefined) therapist.bio = bio;
  if (specialization !== undefined) {
    therapist.specialization = Array.isArray(specialization)
      ? specialization
      : specialization.split(',').map((s) => s.trim()).filter(Boolean);
  }
  if (languages !== undefined) {
    therapist.languages = Array.isArray(languages)
      ? languages
      : languages.split(',').map((l) => l.trim()).filter(Boolean);
  }
  if (profilePhoto !== undefined) therapist.profilePhoto = profilePhoto;
  if (phone !== undefined) therapist.phone = phone;
  if (city !== undefined) therapist.city = city;

  // Validate and update services
  if (services !== undefined) {
    if (!Array.isArray(services)) {
      return sendError(res, { statusCode: 422, message: 'Services must be an array' });
    }
    for (const s of services) {
      if (!s.name || s.name.trim() === '') {
        return sendError(res, { statusCode: 422, message: 'Each service must have a name' });
      }
      if (s.price === undefined || Number(s.price) < 0) {
        return sendError(res, { statusCode: 422, message: 'Service price must be a non-negative number' });
      }
      if (!s.duration || Number(s.duration) < 5) {
        return sendError(res, { statusCode: 422, message: 'Service duration must be at least 5 minutes' });
      }
    }
    therapist.services = services;
  }

  await therapist.save();

  return sendSuccess(res, {
    message: 'Profile updated successfully',
    data: {
      therapist,
    },
  });
});

/**
 * GET /api/therapists/public/:slug
 * Publicly accessible endpoint returning a therapist's public-facing profile.
 */
const getPublicProfile = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const formattedSlug = slugify(slug);
  const cleanSlug = formattedSlug.replace(/^dr-/, '');

  const therapist = await Therapist.findOne({
    $or: [
      { slug: formattedSlug },
      { slug: cleanSlug },
      { slug: `dr-${cleanSlug}` },
    ],
    isActive: true,
  }).select(
    'name slug bio specialization languages services profilePhoto city subscriptionTier createdAt'
  );

  if (!therapist) {
    return sendError(res, {
      statusCode: 404,
      message: `Therapist profile '${slug}' was not found`,
    });
  }

  return sendSuccess(res, {
    message: 'Public profile fetched successfully',
    data: {
      therapist,
    },
  });
});

/**
 * GET /api/therapists/check-slug/:slug
 * Checks if a proposed slug is valid and currently available.
 */
const checkSlugAvailability = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const candidate = slugify(slug);

  if (!isValidSlug(candidate)) {
    return sendSuccess(res, {
      message: 'Invalid slug format',
      data: {
        available: false,
        slug: candidate,
        reason: 'Must be 3-50 lowercase alphanumeric characters and hyphens',
      },
    });
  }

  const query = { slug: candidate };
  // If request has authenticated user, exclude self
  if (req.user && req.user._id) {
    query._id = { $ne: req.user._id };
  }

  const existing = await Therapist.findOne(query);

  return sendSuccess(res, {
    message: existing ? 'Slug is unavailable' : 'Slug is available',
    data: {
      available: !existing,
      slug: candidate,
    },
  });
});

/**
 * GET /api/therapists/public
 * Public directory listing of verified therapists.
 */
const listPublicTherapists = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, parseInt(req.query.limit) || 12);
  const skip = (page - 1) * limit;

  const filter = { isActive: true };
  if (req.query.city) {
    filter.city = new RegExp(req.query.city, 'i');
  }
  if (req.query.specialization) {
    filter.specialization = new RegExp(req.query.specialization, 'i');
  }

  const [therapists, total] = await Promise.all([
    Therapist.find(filter)
      .select('name slug bio specialization languages services profilePhoto city')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Therapist.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Therapists directory fetched',
    data: {
      therapists,
    },
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

module.exports = {
  getMyProfile,
  updateMyProfile,
  getPublicProfile,
  checkSlugAvailability,
  listPublicTherapists,
};
