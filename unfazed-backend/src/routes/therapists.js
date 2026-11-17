const { Router } = require('express');
const { body } = require('express-validator');
const {
  getMyProfile,
  updateMyProfile,
  getPublicProfile,
  checkSlugAvailability,
  listPublicTherapists,
} = require('../controllers/therapistController');
const { protect, authorizeRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = Router();

// ── Public Routes ──────────────────────────────────────────────────────────
// GET /api/therapists/public/:slug – Public profile view
router.get('/public/:slug', getPublicProfile);

// GET /api/therapists/public – Directory listing
router.get('/public', listPublicTherapists);

// GET /api/therapists/check-slug/:slug – Slug availability check
router.get('/check-slug/:slug', checkSlugAvailability);

// ── Protected Routes (Therapist role only) ──────────────────────────────────
// GET /api/therapists/me – Get logged-in therapist profile
router.get('/me', protect, authorizeRoles('therapist'), getMyProfile);

// PUT /api/therapists/me – Update logged-in therapist profile & services
router.put(
  '/me',
  protect,
  authorizeRoles('therapist'),
  [
    body('name')
      .optional()
      .trim()
      .notEmpty()
      .withMessage('Name cannot be empty')
      .isLength({ max: 100 }),
    body('bio')
      .optional()
      .isLength({ max: 2000 })
      .withMessage('Bio cannot exceed 2000 characters'),
    body('slug')
      .optional()
      .matches(/^[a-z0-9-]+$/)
      .withMessage('Slug can only contain lowercase letters, numbers, and hyphens')
      .isLength({ min: 3, max: 50 })
      .withMessage('Slug must be between 3 and 50 characters long'),
    body('phone')
      .optional()
      .matches(/^[6-9]\d{9}$/)
      .withMessage('Please provide a valid 10-digit Indian phone number'),
  ],
  validate,
  updateMyProfile
);

module.exports = router;
