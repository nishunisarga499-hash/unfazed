/**
 * public.js – Unauthenticated public routes.
 * GET /api/public/therapists          → paginated therapist directory
 * GET /api/public/therapist/:slug     → individual public profile
 */
const { Router } = require('express');
const { getPublicProfile, listTherapists } = require('../controllers/therapistController');

const router = Router();

router.get('/therapists', listTherapists);
router.get('/therapist/:slug', getPublicProfile);

module.exports = router;
