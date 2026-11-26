const dotenv = require('dotenv');
dotenv.config();

const connectDB = require('../config/db');
const { seedSubscriptionTierConfigs } = require('./seedTierConfigs');
const { seedTherapists } = require('./seedTherapists');
const Therapist = require('../models/Therapist');

const seedAll = async () => {
  try {
    console.log('🚀 Starting Unfazed Master Seed Process (Synthetic Dummy Data Only)...');
    await connectDB();

    // 1. Seed Subscription Tiers
    console.log('⭐ [1/3] Seeding subscription tier configurations...');
    await seedSubscriptionTierConfigs();

    // 2. Ensure Diverse Therapist Profiles Exist
    console.log('👤 [2/3] Seeding therapist practice profiles & availability...');
    const therapists = await seedTherapists(true);

    console.log('\n======================================================');
    console.log('🎉 UNFAZED MASTER SEED COMPLETED SUCCESSFULLY!');
    console.log('======================================================');
    console.log('Seeded Therapists & Live Branded Links:');
    therapists.forEach((t) => {
      console.log(`  • ${t.name.padEnd(26)} | ${t.email.padEnd(25)} | http://localhost:5173/${t.slug}`);
    });
    console.log('\nDefault Password for all seeded therapists: Password123!');
    console.log('======================================================\n');

    process.exit(0);
  } catch (err) {
    console.error('❌ Master seed failed:', err);
    process.exit(1);
  }
};

if (require.main === module) {
  seedAll();
}

module.exports = { seedAll };
