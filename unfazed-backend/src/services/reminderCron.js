/**
 * reminderCron.js – 24-Hour Automated Appointment Reminder Cron
 * 
 * Runs on a schedule to discover confirmed sessions occurring in ~24 hours
 * and dispatches multi-channel reminders (Email, In-App, WhatsApp stub).
 * Strictly avoids duplicate sends by checking and flagging `reminderSent: true`.
 */

const cron = require('node-cron');
const Session = require('../models/Session');
const { notify24HourReminder } = require('./notificationService');

/**
 * Core reminder processing function.
 * Exposed so unit tests can invoke it directly without waiting for cron intervals.
 */
const checkAndSendReminders = async () => {
  const now = new Date();
  // Window: Between 23 hours from now and 25 hours from now
  const windowStart = new Date(now.getTime() + 23 * 60 * 60 * 1000);
  const windowEnd = new Date(now.getTime() + 25 * 60 * 60 * 1000);

  const upcomingSessions = await Session.find({
    status: 'confirmed',
    reminderSent: { $ne: true },
    slotStart: { $gte: windowStart, $lte: windowEnd },
  }).populate('therapist', 'name email phone slug');

  let sentCount = 0;

  for (const session of upcomingSessions) {
    try {
      await notify24HourReminder(session);
      session.reminderSent = true;
      session.reminderSentAt = new Date();
      await session.save();
      sentCount++;
    } catch (err) {
      console.error(`❌ Failed to send 24h reminder for session ${session._id}:`, err.message);
    }
  }

  return { processed: upcomingSessions.length, sentCount };
};

/**
 * Initializes the cron schedule (runs hourly).
 */
const initReminderCron = () => {
  // Run every hour at minute 0
  const task = cron.schedule('0 * * * *', async () => {
    console.log('⏰ [CRON] Running 24-hour appointment reminder check...');
    const result = await checkAndSendReminders();
    if (result.sentCount > 0) {
      console.log(`✅ [CRON] Dispatched ${result.sentCount} appointment reminders.`);
    }
  });

  return task;
};

module.exports = {
  checkAndSendReminders,
  initReminderCron,
};
