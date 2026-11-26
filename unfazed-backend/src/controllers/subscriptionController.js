const Therapist = require('../models/Therapist');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { getTherapistEntitlements, getTierConfig } = require('../services/entitlementService');
const { sendInApp } = require('../services/notificationService');

/**
 * GET /api/subscriptions/plans
 * Lists all active subscription tier configurations.
 */
const getPlans = asyncHandler(async (req, res) => {
  const plans = await SubscriptionTierConfig.find({ isActive: true })
    .sort({ displayOrder: 1 });

  return sendSuccess(res, {
    message: 'Subscription plans retrieved',
    data: { plans, tiers: plans },
  });
});

/**
 * GET /api/subscriptions/current
 * Retrieves the logged-in therapist's current subscription, entitlements, and usage limits.
 */
const getCurrentSubscription = asyncHandler(async (req, res) => {
  const entitlements = await getTherapistEntitlements(req.user._id);

  if (!entitlements) {
    return sendError(res, { statusCode: 404, message: 'Therapist record not found' });
  }

  return sendSuccess(res, {
    message: 'Current subscription retrieved',
    data: { subscription: entitlements },
  });
});

/**
 * POST /api/subscriptions/upgrade
 * Switches / upgrades the therapist's plan (supports simulated switch or test activation).
 */
const upgradeSubscription = asyncHandler(async (req, res) => {
  const targetTier = req.body.targetTier || req.body.tierId;

  if (!targetTier) {
    return sendError(res, { statusCode: 422, message: 'targetTier is required (e.g. pro, premium)' });
  }

  const normalizedTier = targetTier.toLowerCase().trim();
  const tierConfig = await getTierConfig(normalizedTier);

  if (!tierConfig) {
    return sendError(res, { statusCode: 404, message: `Subscription plan '${targetTier}' does not exist` });
  }

  const therapist = await Therapist.findById(req.user._id);
  if (!therapist) {
    return sendError(res, { statusCode: 404, message: 'Therapist not found' });
  }

  const previousTier = therapist.subscriptionTier;
  therapist.subscriptionTier = normalizedTier;
  therapist.subscriptionStatus = 'active';
  therapist.subscriptionStartedAt = new Date();
  therapist.subscriptionExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days validity
  await therapist.save();

  // Trigger in-app notification
  sendInApp({
    recipient: therapist._id,
    recipientRole: 'therapist',
    type: 'subscription_upgraded',
    title: 'Plan Updated 🎉',
    message: `Your practice subscription has been successfully updated to the ${tierConfig.name} plan.`,
    data: {
      previousTier,
      newTier: normalizedTier,
      activeClientLimit: tierConfig.activeClientLimit,
    },
  }).catch(() => {});

  const updatedEntitlements = await getTherapistEntitlements(therapist._id);

  return sendSuccess(res, {
    message: `Successfully switched to ${tierConfig.name}!`,
    data: {
      tier: normalizedTier,
      therapist: {
        _id: therapist._id,
        name: therapist.name,
        email: therapist.email,
        subscriptionTier: therapist.subscriptionTier,
        subscriptionStatus: therapist.subscriptionStatus,
      },
      subscription: updatedEntitlements,
    },
  });
});

module.exports = {
  getPlans,
  getCurrentSubscription,
  upgradeSubscription,
};
