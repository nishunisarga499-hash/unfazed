const SubscriptionTierConfig = require('../models/SubscriptionTierConfig');

const defaultTiers = [
  {
    tierId: 'free',
    name: 'Starter Solo',
    tagline: 'Ideal for early-career therapists starting private practice',
    priceMonthly: 0,
    priceYearly: 0,
    currency: 'INR',
    activeClientLimit: 3,
    allowedNoteTemplates: ['general'],
    analyticsAccessLevel: 'basic',
    features: {
      exportNotes: false,
      customBranding: false,
      multiSessionPackages: false,
      prioritySupport: false,
    },
    bulletPoints: [
      'Up to 3 active clients',
      'Basic clinical check-in notes',
      'Appointment scheduling & slot picker',
      'Standard advance fee payments',
      'Overview active client summary',
    ],
    isActive: true,
    displayOrder: 1,
  },
  {
    tierId: 'pro',
    name: 'Professional Practice',
    tagline: 'Full practice workflows, SOAP & DAP notes, and revenue analytics',
    priceMonthly: 999,
    priceYearly: 9990,
    currency: 'INR',
    activeClientLimit: 25,
    allowedNoteTemplates: ['general', 'soap', 'dap'],
    analyticsAccessLevel: 'advanced',
    features: {
      exportNotes: true,
      customBranding: false,
      multiSessionPackages: true,
      prioritySupport: false,
    },
    bulletPoints: [
      'Up to 25 active clients',
      'Structured SOAP and DAP clinical note templates',
      'Monthly revenue trend graphs & historical charts',
      'Attendance & no-show rate metrics',
      'Multi-session packages (3, 6, 12 sessions)',
      'Automated 24-hour appointment reminders',
    ],
    isActive: true,
    displayOrder: 2,
  },
  {
    tierId: 'premium',
    name: 'Growth & Clinic',
    tagline: 'Unlimited client capacity, priority support, and advanced intelligence',
    priceMonthly: 2499,
    priceYearly: 24990,
    currency: 'INR',
    activeClientLimit: 999999, // Unlimited
    allowedNoteTemplates: ['general', 'soap', 'dap'],
    analyticsAccessLevel: 'advanced',
    features: {
      exportNotes: true,
      customBranding: true,
      multiSessionPackages: true,
      prioritySupport: true,
    },
    bulletPoints: [
      'Unlimited active clients',
      'All clinical documentation templates with versioning',
      'Comprehensive financial analytics & retention trends',
      'Custom branding & personal domain readiness',
      'Priority WhatsApp & phone support',
    ],
    isActive: true,
    displayOrder: 3,
  },
];

const seedSubscriptionTierConfigs = async () => {
  try {
    for (const tier of defaultTiers) {
      await SubscriptionTierConfig.findOneAndUpdate(
        { tierId: tier.tierId },
        { $set: tier },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }
    console.log('✅ Subscription tier configurations seeded successfully');
  } catch (err) {
    console.error('❌ Failed to seed subscription tiers:', err.message);
  }
};

module.exports = {
  defaultTiers,
  seedSubscriptionTierConfigs,
};
