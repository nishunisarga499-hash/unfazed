const { canAccess } = require('../services/entitlementService');
const { sendError } = require('../utils/apiResponse');

/**
 * Express middleware to enforce feature access and usage limits.
 *
 * @param {string} featureKey - Name of feature or limit to verify
 * @param {function} [getContextFn] - Optional callback returning extra context from req (e.g. req => ({ templateType: req.body.templateType }))
 */
const requireFeature = (featureKey, getContextFn) => {
  return async (req, res, next) => {
    try {
      if (!req.user || req.user.role !== 'therapist') {
        return sendError(res, {
          statusCode: 403,
          message: 'Therapist authorization required for subscription entitlement verification.',
        });
      }

      const context = typeof getContextFn === 'function' ? getContextFn(req) : {};
      const decision = await canAccess(req.user._id, featureKey, context);

      if (!decision.allowed) {
        return sendError(res, {
          statusCode: 403,
          message: decision.reason || 'This feature is not available on your current subscription plan.',
          errors: [decision.reason],
          data: {
            featureKey,
            upgradeRequired: true,
            upgradeSuggestion: decision.upgradeSuggestion,
            currentUsage: decision.currentUsage,
            limit: decision.limit,
          },
        });
      }

      req.entitlementDecision = decision;
      next();
    } catch (err) {
      console.error(`Entitlement check error (${featureKey}):`, err.message);
      return sendError(res, {
        statusCode: 500,
        message: 'Failed to verify subscription entitlements.',
      });
    }
  };
};

module.exports = {
  requireFeature,
};
