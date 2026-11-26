const dotenv = require('dotenv');
dotenv.config();

const connectDB = require('../config/db');
const { seedSubscriptionTierConfigs } = require('./seedTierConfigs');
const { seedAnalyticsDemoData } = require('./seedAnalyticsDemo');
const Therapist = require('../models/Therapist');
const User = require('../models/User');

const seedAll = async () => {
  try {
    console.log('🚀 Starting Unfazed Master Seed Process (Synthetic Dummy Data Only)...');
    await connectDB();

    // 1. Seed Subscription Tiers
    console.log('⭐ [1/3] Seeding subscription tier configurations...');
    await seedSubscriptionTierConfigs();

    // 2. Ensure Default Demo Therapist Exists
    console.log('👤 [2/3] Verifying default demo therapist...');
    let demoTherapist = await Therapist.findOne({ email: 'dr.vasu@unfazed.in' });
    if (!demoTherapist) {
      demoTherapist = await Therapist.create({
        name: 'Dr. Vasundhara Sen',
        email: 'dr.vasu@unfazed.in',
        password: 'Password123!', // Pre-hook hashes with bcrypt
        role: 'therapist',
        slug: 'dr-vasundhara-sen',
        bio: 'Licensed Clinical Psychologist with 8+ years experience specializing in CBT, anxiety management, and relationship therapy.',
        specialization: ['Anxiety & Depression', 'Cognitive Behavioral Therapy (CBT)', 'Mindfulness'],
        languages: ['English', 'Hindi'],
        phone: '9876543210',
        city: 'Bengaluru, India',
        consultationFee: 1500,
        currency: 'INR',
        subscriptionTier: 'pro',
        subscriptionStatus: 'active',
        isActive: true,
        services: [
          { name: 'Individual Therapy Consultation', description: 'One-on-one session', duration: 50, price: 1500 },
          { name: 'Initial Clinical Intake Assessment', description: 'Comprehensive diagnostic evaluation', duration: 60, price: 2000 },
        ],
      });
      console.log('   ✓ Created demo therapist: dr.vasu@unfazed.in / Password123!');
    } else {
      console.log('   ✓ Demo therapist exists: ' + demoTherapist.email);
    }

    // 3. Seed Realistic Multi-Month Sessions & Payments for Analytics
    console.log('📊 [3/3] Seeding realistic analytics session and captured payment records...');
    const therapists = await Therapist.find({ isActive: true });
    for (const t of therapists) {
      await seedAnalyticsDemoData(t.email);
    }

    console.log('\n======================================================');
    console.log('🎉 UNFAZED MASTER SEED COMPLETED SUCCESSFULLY!');
    console.log('======================================================');
    console.log('Demo Credentials for Evaluation:');
    console.log('  Role: Therapist');
    console.log('  Email: dr.vasu@unfazed.in (or your registered email)');
    console.log('  Password: Password123!');
    console.log('  Public Branded Link: http://localhost:5173/dr-vasundhara-sen');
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
