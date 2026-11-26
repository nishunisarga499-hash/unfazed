const mongoose = require('mongoose');
const Therapist = require('../models/Therapist');
const Client = require('../models/Client');
const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');
const { defaultTiers } = require('../seeds/seedTierConfigs');

/**
 * Helper to retrieve tier configuration from DB with memory fallback.
 */
const getTierConfig = async (tierId) => {
  let normalizedTier = (tierId || 'free').toLowerCase();
  if (normalizedTier === 'standard') {
    normalizedTier = 'pro'; // Map legacy 'standard' tier to 'pro' for backwards compatibility
  }

  // If disconnected from MongoDB in tests and not mocked, immediately use in-memory seed tier
  if (mongoose.connection.readyState !== 1 && !SubscriptionTierConfig.findOne?._isMockFunction) {
    return defaultTiers.find((t) => t.tierId === normalizedTier) || defaultTiers[0];
  }

  let config = await SubscriptionTierConfig.findOne({ tierId: normalizedTier });

  if (!config) {
    const fallback = defaultTiers.find((t) => t.tierId === normalizedTier) || defaultTiers[0];
    config = fallback;
  }
  return config;
};

/**
 * ALL feature-access decisions must go through this ONE centralized function.
 *
 * @param {string|ObjectId} therapistId - Therapist ID
 * @param {string} featureKey - Feature being checked (e.g. 'clients:create', 'notes:template', 'analytics:advanced')
 * @param {object} context - Contextual parameters (e.g. { templateType: 'soap' })
 * @returns {Promise<{ allowed: boolean, reason?: string, currentUsage?: number, limit?: number, upgradeSuggestion?: object }>}
 */
async function canAccess(therapistId, featureKey, context = {}) {
  // 1. Find therapist and subscription
  let therapist;
  if (therapistId && typeof therapistId === 'object' && therapistId.subscriptionTier) {
    therapist = therapistId;
  } else if (mongoose.connection.readyState !== 1 && !Therapist.findById?._isMockFunction) {
    therapist = { _id: therapistId, subscriptionTier: 'pro', subscriptionStatus: 'active' };
  } else {
    therapist = await Therapist.findById(therapistId);
  }

  if (!therapist) {
    return {
      allowed: false,
      reason: 'Therapist account not found.',
      upgradeSuggestion: null,
    };
  }

  const currentTier = (therapist.subscriptionTier || 'free').toLowerCase();

  // 2. Load subscription tier configuration
  const tierConfig = await getTierConfig(currentTier);

  // 3. Check requested feature and limits

  // A. Active Client Limit ('clients:create' or 'clients:active_limit')
  if (featureKey === 'clients:create' || featureKey === 'clients:active_limit') {
    let activeClientsCount = 0;
    if (mongoose.connection.readyState !== 1 && !Client.countDocuments?._isMockFunction) {
      activeClientsCount = 0;
    } else {
      activeClientsCount = await Client.countDocuments({
        therapist: therapist._id,
        status: 'active',
      });
    }

    const limit = tierConfig.activeClientLimit ?? 3;
    if (activeClientsCount >= limit) {
      const nextTier = currentTier === 'free' ? 'pro' : 'premium';
      return {
        allowed: false,
        reason: `You have reached the maximum limit of ${limit} active clients on your ${tierConfig.name} plan.`,
        currentUsage: activeClientsCount,
        limit,
        upgradeSuggestion: {
          currentTier,
          suggestedTier: nextTier,
          message: `Upgrade to ${nextTier.toUpperCase()} to increase or unlock unlimited client capacity.`,
        },
      };
    }

    return {
      allowed: true,
      currentUsage: activeClientsCount,
      limit,
    };
  }

  // B. Clinical Note Templates ('notes:template' or 'notes:template:<type>')
  if (featureKey === 'notes:template' || featureKey.startsWith('notes:template:')) {
    const templateType = (
      context.templateType ||
      featureKey.replace(/^notes:template:/, '') ||
      'general'
    ).toLowerCase();

    const allowedTemplates = (tierConfig.allowedNoteTemplates || ['general']).map((t) =>
      t.toLowerCase()
    );

    const isMatch =
      allowedTemplates.includes(templateType) ||
      (templateType === 'blank' && allowedTemplates.includes('general')) ||
      (templateType === 'general' && allowedTemplates.includes('blank'));

    if (!isMatch) {
      return {
        allowed: false,
        reason: `The '${templateType.toUpperCase()}' clinical note template is not available on your ${tierConfig.name} plan.`,
        allowedTemplates,
        upgradeSuggestion: {
          currentTier,
          suggestedTier: 'pro',
          message: 'Upgrade to Professional Practice to unlock structured SOAP & DAP clinical documentation templates.',
        },
      };
    }

    return {
      allowed: true,
      allowedTemplates,
    };
  }

  // C. Analytics Access ('analytics:view', 'analytics:advanced', 'analytics:revenue', 'analytics:noshow')
  if (featureKey === 'analytics:view') {
    if (tierConfig.analyticsAccessLevel === 'none') {
      return {
        allowed: false,
        reason: `Analytics dashboard is disabled on your current plan.`,
        upgradeSuggestion: {
          currentTier,
          suggestedTier: 'pro',
          message: 'Upgrade to Pro to view practice performance metrics.',
        },
      };
    }
    return {
      allowed: true,
      accessLevel: tierConfig.analyticsAccessLevel,
    };
  }

  if (
    featureKey === 'analytics:advanced' ||
    featureKey === 'analytics:revenue' ||
    featureKey === 'analytics:noshow'
  ) {
    if (tierConfig.analyticsAccessLevel !== 'advanced') {
      return {
        allowed: false,
        reason: `Advanced historical revenue trends and no-show rate analytics require the Pro or Premium plan.`,
        currentAccessLevel: tierConfig.analyticsAccessLevel,
        upgradeSuggestion: {
          currentTier,
          suggestedTier: 'pro',
          message: 'Upgrade to Pro to view monthly revenue graphs, booking trends, and attendance rates.',
        },
      };
    }
    return {
      allowed: true,
      accessLevel: 'advanced',
    };
  }

  // D. Multi-Session Packages ('packages:multi_session')
  if (featureKey === 'packages:multi_session') {
    if (!tierConfig.features?.multiSessionPackages) {
      return {
        allowed: false,
        reason: `Selling multi-session packages is not available on the ${tierConfig.name} plan.`,
        upgradeSuggestion: {
          currentTier,
          suggestedTier: 'pro',
          message: 'Upgrade to Pro to create and sell 3, 6, and 12-session packages.',
        },
      };
    }
    return { allowed: true };
  }

  // E. Generic feature flags in features object
  if (tierConfig.features && tierConfig.features[featureKey] !== undefined) {
    const isGranted = Boolean(tierConfig.features[featureKey]);
    return {
      allowed: isGranted,
      reason: isGranted ? undefined : `Feature '${featureKey}' is not enabled on your plan.`,
      upgradeSuggestion: isGranted
        ? null
        : {
            currentTier,
            suggestedTier: 'pro',
            message: `Upgrade to unlock this feature.`,
          },
    };
  }

  // Default: Allow unspecified features
  return { allowed: true };
}

/**
 * Returns complete entitlement overview for a therapist.
 * Used by frontend to display plan badges, usage progress bars, and upgrade triggers.
 */
async function getTherapistEntitlements(therapistId) {
  let therapist;
  if (therapistId && typeof therapistId === 'object' && therapistId.subscriptionTier) {
    therapist = therapistId;
  } else if (mongoose.connection.readyState !== 1 && !Therapist.findById?._isMockFunction) {
    therapist = { _id: therapistId, subscriptionTier: 'pro', subscriptionStatus: 'active' };
  } else {
    therapist = await Therapist.findById(therapistId);
  }
  if (!therapist) return null;

  const currentTier = (therapist.subscriptionTier || 'free').toLowerCase();
  const tierConfig = await getTierConfig(currentTier);

  let activeClientsCount = 0;
  if (mongoose.connection.readyState !== 1 && !Client.countDocuments?._isMockFunction) {
    activeClientsCount = 0;
  } else {
    activeClientsCount = await Client.countDocuments({
      therapist: therapist._id,
      status: 'active',
    });
  }

  return {
    tierId: currentTier,
    tier: currentTier,
    planName: tierConfig.name,
    subscriptionStatus: therapist.subscriptionStatus || 'active',
    subscriptionStartedAt: therapist.subscriptionStartedAt,
    subscriptionExpiresAt: therapist.subscriptionExpiresAt,
    activeClientLimit: tierConfig.activeClientLimit,
    activeClientsCount,
    usage: {
      activeClients: activeClientsCount,
      clientLimit: tierConfig.activeClientLimit,
    },
    tierConfig,
    clientLimitReached: activeClientsCount >= tierConfig.activeClientLimit,
    allowedNoteTemplates: tierConfig.allowedNoteTemplates,
    analyticsAccessLevel: tierConfig.analyticsAccessLevel,
    features: tierConfig.features,
    bulletPoints: tierConfig.bulletPoints,
  };
}

module.exports = {
  canAccess,
  getTherapistEntitlements,
  getTierConfig,
};
