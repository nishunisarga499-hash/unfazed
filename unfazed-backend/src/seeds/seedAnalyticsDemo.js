const mongoose = require('mongoose');
const Therapist = require('../models/Therapist');
const Session = require('../models/Session');
const Payment = require('../models/Payment');
const Client = require('../models/Client');
const User = require('../models/User');

/**
 * Seeds realistic multi-month session history and captured payments for analytics demonstration.
 * Target therapist: Dr. Nidhara / vasu@gmail.com (or first therapist in DB).
 */
const seedAnalyticsDemoData = async (target = 'vasu@gmail.com') => {
  try {
    let therapist;
    if (target && target._id) {
      therapist = target;
    } else if (target && typeof target === 'string') {
      if (mongoose.Types.ObjectId.isValid(target)) {
        therapist = await Therapist.findById(target);
      }
      if (!therapist) {
        therapist = await Therapist.findOne({ email: target.toLowerCase().trim() });
      }
      if (!therapist) {
        const therapistUser = await User.findOne({ email: target.toLowerCase().trim() });
        if (therapistUser) {
          therapist = await Therapist.findOne({ user: therapistUser._id });
        }
      }
    }
    if (!therapist) {
      therapist = await Therapist.findOne();
    }

    if (!therapist) {
      console.log('⚠️ No therapist found to seed analytics data for.');
      return null;
    }

    console.log(`🌱 Seeding analytics demo data for therapist: ${therapist.name || 'Therapist'} (${therapist._id})`);

    // Ensure we have at least 3 clients for this therapist
    const clientData = [
      { name: 'Vasu Sharma', email: 'vasu.sharma@example.com', phone: '+91 98765 43210' },
      { name: 'Ananya Deshmukh', email: 'ananya.d@example.com', phone: '+91 98765 43211' },
      { name: 'Rohan Mehta', email: 'rohan.m@example.com', phone: '+91 98765 43212' },
    ];

    const seededClients = [];
    for (const c of clientData) {
      let client = await Client.findOne({ therapist: therapist._id, email: c.email });
      if (!client) {
        client = await Client.create({
          therapist: therapist._id,
          name: c.name,
          email: c.email,
          phone: c.phone,
          status: 'active',
          intakeStatus: 'completed',
          totalSessions: 10,
        });
      }
      seededClients.push(client);
    }

    // Clean up previous dummy demo sessions and payments to keep seed idempotent
    const existingDemoSessions = await Session.find({
      therapist: therapist._id,
      'clientDetails.email': { $in: clientData.map((c) => c.email) },
    }).select('_id');
    const sessionIds = existingDemoSessions.map((s) => s._id);

    if (sessionIds.length > 0) {
      await Payment.deleteMany({
        therapist: therapist._id,
        session: { $in: sessionIds },
      });
      await Session.deleteMany({
        _id: { $in: sessionIds },
      });
    }

    const monthlyDistribution = [
      { year: 2026, month: 6, completed: 5, noShow: 1, fee: 1500 },  // ₹7,500
      { year: 2026, month: 7, completed: 7, noShow: 1, fee: 1500 },  // ₹10,500
      { year: 2026, month: 8, completed: 10, noShow: 2, fee: 1500 }, // ₹15,000
      { year: 2026, month: 9, completed: 13, noShow: 1, fee: 1500 }, // ₹19,500
      { year: 2026, month: 10, completed: 16, noShow: 2, fee: 1500 },// ₹24,000
      { year: 2026, month: 11, completed: 12, noShow: 1, fee: 1500 },// ₹18,000
    ];

    let totalCreatedSessions = 0;
    let totalCreatedPayments = 0;

    for (const dist of monthlyDistribution) {
      // Completed sessions
      for (let i = 0; i < dist.completed; i++) {
        const client = seededClients[i % seededClients.length];
        const day = Math.min(28, (i * 2) + 1);
        const slotStart = new Date(dist.year, dist.month - 1, day, 10 + (i % 6), 0, 0);
        const slotEnd = new Date(dist.year, dist.month - 1, day, 10 + (i % 6), 50, 0);

        const session = await Session.create({
          therapist: therapist._id,
          clientRecord: client._id,
          clientDetails: {
            name: client.name,
            email: client.email,
            phone: client.phone,
          },
          service: {
            name: 'Individual Therapy Consultation',
            duration: 50,
            price: dist.fee,
          },
          slotStart,
          slotEnd,
          timezone: 'Asia/Kolkata',
          status: 'completed',
          paymentStatus: 'paid',
          intakeCompleted: true,
          isGated: false,
        });

        // Create corresponding captured payment with valid client reference
        await Payment.create({
          therapist: therapist._id,
          session: session._id,
          client: client._id,
          clientRecord: client._id,
          amount: dist.fee,
          currency: 'INR',
          status: 'captured',
          gateway: 'razorpay',
          razorpayPaymentId: `pay_demo_${dist.year}_${dist.month}_${i}_${Date.now().toString(36)}`,
          paymentType: 'session_fee',
          method: 'upi',
          paidAt: slotStart,
          createdAt: slotStart,
          updatedAt: slotStart,
        });

        totalCreatedSessions++;
        totalCreatedPayments++;
      }

      // No-show sessions
      for (let j = 0; j < dist.noShow; j++) {
        const client = seededClients[j % seededClients.length];
        const day = 15 + j;
        const slotStart = new Date(dist.year, dist.month - 1, day, 16, 0, 0);
        const slotEnd = new Date(dist.year, dist.month - 1, day, 16, 50, 0);

        await Session.create({
          therapist: therapist._id,
          clientRecord: client._id,
          clientDetails: {
            name: client.name,
            email: client.email,
            phone: client.phone,
          },
          service: {
            name: 'Individual Therapy Consultation',
            duration: 50,
            price: dist.fee,
          },
          slotStart,
          slotEnd,
          timezone: 'Asia/Kolkata',
          status: 'no-show',
          paymentStatus: 'paid',
          intakeCompleted: true,
          isGated: false,
        });

        totalCreatedSessions++;
      }
    }

    console.log(`✅ Seeded ${totalCreatedSessions} realistic sessions and ${totalCreatedPayments} captured payments.`);
    return {
      therapistId: therapist._id,
      sessionsCount: totalCreatedSessions,
      paymentsCount: totalCreatedPayments,
      totalRevenue: 94500,
    };
  } catch (err) {
    console.error('❌ Error seeding analytics demo data:', err);
    throw err;
  }
};

// Allow running directly via node CLI: node src/seeds/seedAnalyticsDemo.js
if (require.main === module) {
  require('dotenv').config();
  const connectDB = require('../config/db');

  connectDB()
    .then(async () => {
      await seedAnalyticsDemoData();
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}

module.exports = { seedAnalyticsDemoData };
