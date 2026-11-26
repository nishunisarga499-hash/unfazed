const express = require('express');
const router = express.Router();
const {
  getPlans,
  getCurrentSubscription,
  upgradeSubscription,
} = require('../controllers/subscriptionController');
const { protect, authorizeRoles } = require('../middleware/auth');

// Public route to view plans
router.get('/plans', getPlans);

// Protected therapist routes
router.use(protect, authorizeRoles('therapist'));

router.get('/current', getCurrentSubscription);
router.post('/upgrade', upgradeSubscription);

module.exports = router;
