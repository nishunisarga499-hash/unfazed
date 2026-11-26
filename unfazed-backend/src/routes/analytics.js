const express = require('express');
const router = express.Router();
const {
  getAnalyticsOverview,
  getRevenueTrend,
  getSessionsBreakdown,
  seedDemoAnalytics,
} = require('../controllers/analyticsController');
const { protect, authorizeRoles } = require('../middleware/auth');
const { requireFeature } = require('../middleware/entitlement');

router.use(protect, authorizeRoles('therapist'));

// Overview (accessible for tiers with basic or advanced analytics)
router.get('/overview', requireFeature('analytics:view'), getAnalyticsOverview);

// Advanced analytics requiring pro or premium tier
router.get('/revenue-trend', requireFeature('analytics:revenue'), getRevenueTrend);
router.get('/sessions-breakdown', requireFeature('analytics:noshow'), getSessionsBreakdown);
router.post('/seed-demo', seedDemoAnalytics);

module.exports = router;
