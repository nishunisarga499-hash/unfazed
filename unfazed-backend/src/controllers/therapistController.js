/**
 * therapistController.js – Therapist profile CRUD + public profile by slug.
 */
const TherapistProfile = require('../models/TherapistProfile');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { slugify, uniqueSlug } = require('../utils/slugify');

// ── GET /api/therapist/profile  (private – own profile) ───────────────────
const getMyProfile = asyncHandler(async (req, res) => {
  const profile = await TherapistProfile.findOne({ user: req.user.id }).populate(
    'user',
    'name email phone avatar'
  );
  if (!profile) return sendError(res, { statusCode: 404, message: 'Therapist profile not found' });
  return sendSuccess(res, { message: 'Profile fetched', data: { profile } });
});

// ── PATCH /api/therapist/profile  (private – own profile) ─────────────────
const updateMyProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    'bio', 'specialisations', 'qualifications', 'yearsOfExperience',
    'languages', 'approachesUsed', 'licenseNumber', 'sessionFee',
    'sessionDurationMins', 'timezone', 'isAcceptingClients', 'profilePicture',
    'bannerImage', 'websiteUrl', 'socialLinks', 'city', 'state',
    'offersOnlineSession', 'offersInPersonSession',
  ];

  const updates = {};
  allowedFields.forEach((f) => {
    if (req.body[f] !== undefined) updates[f] = req.body[f];
  });

  // Handle slug update
  if (req.body.slug) {
    const newSlug = slugify(req.body.slug);
    const taken = await TherapistProfile.findOne({
      slug: newSlug,
      user: { $ne: req.user.id },
    });
    if (taken) return sendError(res, { statusCode: 409, message: 'That slug is already taken' });
    updates.slug = newSlug;
  }

  const profile = await TherapistProfile.findOneAndUpdate(
    { user: req.user.id },
    { $set: updates },
    { new: true, runValidators: true }
  ).populate('user', 'name email phone avatar');

  if (!profile) return sendError(res, { statusCode: 404, message: 'Profile not found' });
  return sendSuccess(res, { message: 'Profile updated', data: { profile } });
});

// ── PATCH /api/therapist/user  (private – update User base fields) ─────────
const updateUserInfo = asyncHandler(async (req, res) => {
  const allowed = ['name', 'phone', 'avatar'];
  const updates = {};
  allowed.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

  const user = await User.findByIdAndUpdate(req.user.id, { $set: updates }, {
    new: true,
    runValidators: true,
  });
  return sendSuccess(res, { message: 'User info updated', data: { user } });
});

// ── GET /api/public/therapist/:slug  (public) ─────────────────────────────
const getPublicProfile = asyncHandler(async (req, res) => {
  const profile = await TherapistProfile.findOne({ slug: req.params.slug }).populate(
    'user',
    'name avatar'
  );
  if (!profile) return sendError(res, { statusCode: 404, message: 'Therapist not found' });
  if (!profile.isAcceptingClients) {
    return sendError(res, { statusCode: 403, message: 'This therapist is not accepting new clients' });
  }
  return sendSuccess(res, { message: 'Public profile fetched', data: { profile } });
});

// ── GET /api/public/therapists  (public – paginated directory) ────────────
const listTherapists = asyncHandler(async (req, res) => {
  const page  = Math.max(1, parseInt(req.query.page)  || 1);
  const limit = Math.min(50, parseInt(req.query.limit) || 12);
  const skip  = (page - 1) * limit;

  const filter = { isAcceptingClients: true };
  if (req.query.city)           filter.city = new RegExp(req.query.city, 'i');
  if (req.query.specialisation) filter.specialisations = new RegExp(req.query.specialisation, 'i');

  const [profiles, total] = await Promise.all([
    TherapistProfile.find(filter)
      .populate('user', 'name avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    TherapistProfile.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Therapists fetched',
    data: { profiles },
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

module.exports = { getMyProfile, updateMyProfile, updateUserInfo, getPublicProfile, listTherapists };
