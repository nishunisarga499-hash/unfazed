/**
 * notificationService.js – Multi-Channel Notification Dispatcher
 * 
 * Supports:
 * 1. In-App: Real-time via Socket.io + persistent MongoDB Notification record.
 * 2. Email: Formatted HTML & text emails via Nodemailer (configurable via SMTP).
 * 3. WhatsApp (Stub): Notification channel interface designed for WhatsApp Business
 *    providers (Twilio / Gupshup / Cloud API).
 */

const mongoose = require('mongoose');
const nodemailer = require('nodemailer');
const Notification = require('../models/Notification');
const { getIO } = require('../sockets');

// ── 1. Email Channel Setup (Nodemailer) ──────────────────────────────────────
let emailTransporter = null;

const getEmailTransporter = () => {
  if (emailTransporter) return emailTransporter;

  if (process.env.SMTP_HOST && process.env.SMTP_USER) {
    emailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  } else {
    // Development / fallback stream transport
    emailTransporter = {
      sendMail: async (mailOptions) => {
        console.log(`📧 [EMAIL-DISPATCH] To: ${mailOptions.to} | Subject: "${mailOptions.subject}"`);
        return { messageId: `mock_email_${Date.now()}` };
      },
    };
  }
  return emailTransporter;
};

const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const transporter = getEmailTransporter();
    const from = process.env.EMAIL_FROM || 'Unfazed Support <notifications@unfazed.in>';
    const info = await transporter.sendMail({
      from,
      to,
      subject,
      text: text || html?.replace(/<[^>]+>/g, '') || '',
      html,
    });
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error('❌ Failed to send email:', err.message);
    return { success: false, error: err.message };
  }
};

// ── 2. WhatsApp Notification Channel (STUB) ─────────────────────────────────
/**
 * WhatsApp Integration Stub:
 * Clean notification interface that queues and logs outbound WhatsApp messages.
 * Designed so a live provider (Meta WhatsApp Cloud API, Twilio, Gupshup)
 * can be plugged in later by modifying only this function.
 */
const sendWhatsApp = async ({ to, message, templateName = 'general_alert', templateData = {} }) => {
  const normalizedPhone = to ? String(to).replace(/[^\d+]/g, '') : 'UNKNOWN';
  console.log(`📱 [WHATSAPP-STUB] To: ${normalizedPhone} | Template: "${templateName}"`);
  console.log(`   Message Preview: "${message.substring(0, 100)}..."`);

  return {
    success: true,
    provider: 'whatsapp-stub',
    messageId: `wa_stub_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    recipient: normalizedPhone,
    templateName,
    templateData,
    sentAt: new Date(),
  };
};

// ── 3. In-App Notification Channel (Socket.io + MongoDB) ────────────────────
const sendInApp = async ({ recipient, recipientModel, recipientRole, type, title, message, data }) => {
  try {
    let notif;
    if (mongoose.connection && mongoose.connection.readyState !== 1 && process.env.NODE_ENV === 'test') {
      notif = {
        _id: `mock_notif_${Date.now()}`,
        recipient,
        recipientRole,
        type,
        title,
        message,
        data: data || {},
        read: false,
        createdAt: new Date(),
      };
    } else {
      notif = await Notification.create({
        recipient,
        recipientModel: recipientModel || (recipientRole === 'therapist' ? 'Therapist' : 'User'),
        recipientRole,
        type,
        title,
        message,
        data: data || {},
        channels: [{ channel: 'in-app', status: 'delivered', sentAt: new Date() }],
      });
    }

    // Real-time broadcast if socket is active
    try {
      const io = getIO();
      if (io) {
        io.to(`user:${recipient.toString()}`).emit('notification:new', notif);
      }
    } catch {
      // Socket not active or unit test environment
    }

    return notif;
  } catch (err) {
    console.error('❌ Failed to save in-app notification:', err.message);
    return null;
  }
};

// ── 4. Unified Event Triggers ───────────────────────────────────────────────

/**
 * Triggered on successful appointment booking / payment confirmation.
 */
const notifyBookingConfirmed = async (session) => {
  if (!session) return;

  const therapist = session.therapist;
  const clientName = session.clientDetails?.name || 'Client';
  const clientEmail = session.clientDetails?.email;
  const clientPhone = session.clientDetails?.phone;
  const slotDate = new Date(session.slotStart).toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const slotTime = new Date(session.slotStart).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const sessionService = session.service?.name || 'Therapy Consultation';

  // 1. Notify Client
  if (clientEmail) {
    await sendEmail({
      to: clientEmail,
      subject: `Booking Confirmed: ${sessionService} on ${slotDate}`,
      html: `
        <h2>Your Session is Confirmed!</h2>
        <p>Dear ${clientName},</p>
        <p>Your appointment with <strong>${therapist?.name || 'your therapist'}</strong> has been confirmed.</p>
        <ul>
          <li><strong>Service:</strong> ${sessionService}</li>
          <li><strong>Date:</strong> ${slotDate}</li>
          <li><strong>Time:</strong> ${slotTime} (IST)</li>
        </ul>
        <p>Thank you for choosing Unfazed.</p>
      `,
    });
  }

  if (clientPhone) {
    await sendWhatsApp({
      to: clientPhone,
      templateName: 'booking_confirmation',
      message: `Hi ${clientName}, your appointment with ${therapist?.name || 'your therapist'} for ${sessionService} is confirmed for ${slotDate} at ${slotTime} (IST).`,
    });
  }

  if (session.client) {
    await sendInApp({
      recipient: session.client,
      recipientModel: 'User',
      recipientRole: 'client',
      type: 'booking_confirmed',
      title: 'Appointment Confirmed',
      message: `Your session on ${slotDate} at ${slotTime} is confirmed.`,
      data: { sessionId: session._id },
    });
  }

  // 2. Notify Therapist
  if (therapist) {
    await sendInApp({
      recipient: therapist._id || therapist,
      recipientModel: 'Therapist',
      recipientRole: 'therapist',
      type: 'booking_confirmed',
      title: 'New Appointment Booked',
      message: `${clientName} booked a session for ${slotDate} at ${slotTime}.`,
      data: { sessionId: session._id },
    });

    if (therapist.email) {
      await sendEmail({
        to: therapist.email,
        subject: `New Booking: ${clientName} on ${slotDate} at ${slotTime}`,
        html: `
          <h2>New Session Booked</h2>
          <p>Hi ${therapist.name || 'Doctor'},</p>
          <p><strong>${clientName}</strong> has scheduled an appointment:</p>
          <ul>
            <li><strong>Service:</strong> ${sessionService}</li>
            <li><strong>Date & Time:</strong> ${slotDate} at ${slotTime}</li>
            <li><strong>Client Email:</strong> ${clientEmail}</li>
            <li><strong>Client Phone:</strong> ${clientPhone}</li>
          </ul>
        `,
      });
    }
  }
};

/**
 * Triggered on appointment cancellation.
 */
const notifyBookingCancelled = async (session, cancelledBy, reason) => {
  if (!session) return;

  const therapist = session.therapist;
  const clientName = session.clientDetails?.name || 'Client';
  const clientEmail = session.clientDetails?.email;
  const clientPhone = session.clientDetails?.phone;
  const slotDate = new Date(session.slotStart).toLocaleDateString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const cancelNotice = `Appointment on ${slotDate} was cancelled${reason ? `: "${reason}"` : '.'}`;

  // Notify Client
  if (clientEmail) {
    await sendEmail({
      to: clientEmail,
      subject: `Session Cancelled: Appointment on ${slotDate}`,
      html: `
        <h2>Appointment Cancelled</h2>
        <p>Dear ${clientName},</p>
        <p>Your session scheduled for <strong>${slotDate}</strong> has been cancelled by ${cancelledBy}.</p>
        ${reason ? `<p><strong>Reason:</strong> ${reason}</p>` : ''}
        <p>You can visit your therapist's practice page to schedule another time.</p>
      `,
    });
  }

  if (clientPhone) {
    await sendWhatsApp({
      to: clientPhone,
      templateName: 'booking_cancellation',
      message: `Your appointment on ${slotDate} has been cancelled${reason ? ` (${reason})` : ''}.`,
    });
  }

  if (session.client) {
    await sendInApp({
      recipient: session.client,
      recipientModel: 'User',
      recipientRole: 'client',
      type: 'booking_cancelled',
      title: 'Appointment Cancelled',
      message: cancelNotice,
      data: { sessionId: session._id },
    });
  }

  // Notify Therapist
  if (therapist) {
    await sendInApp({
      recipient: therapist._id || therapist,
      recipientModel: 'Therapist',
      recipientRole: 'therapist',
      type: 'booking_cancelled',
      title: 'Session Cancelled',
      message: `${clientName}'s appointment on ${slotDate} was cancelled by ${cancelledBy}.`,
      data: { sessionId: session._id },
    });
  }
};

/**
 * 24-Hour Appointment Reminder Notification.
 */
const notify24HourReminder = async (session) => {
  if (!session) return;

  const therapist = session.therapist;
  const clientName = session.clientDetails?.name || 'Client';
  const clientEmail = session.clientDetails?.email;
  const clientPhone = session.clientDetails?.phone;
  const slotDate = new Date(session.slotStart).toLocaleDateString('en-IN', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const slotTime = new Date(session.slotStart).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });

  // Client Email
  if (clientEmail) {
    await sendEmail({
      to: clientEmail,
      subject: `Reminder: Therapy Session Tomorrow at ${slotTime}`,
      html: `
        <h2>Appointment Reminder</h2>
        <p>Dear ${clientName},</p>
        <p>This is a reminder that you have an upcoming therapy session tomorrow:</p>
        <ul>
          <li><strong>Therapist:</strong> ${therapist?.name || 'Your Therapist'}</li>
          <li><strong>Date:</strong> ${slotDate}</li>
          <li><strong>Time:</strong> ${slotTime} (IST)</li>
        </ul>
        <p>Please ensure you are in a quiet, private space with good internet connectivity.</p>
      `,
    });
  }

  // Client WhatsApp
  if (clientPhone) {
    await sendWhatsApp({
      to: clientPhone,
      templateName: 'reminder_24h',
      message: `Reminder: You have a session with ${therapist?.name || 'your therapist'} tomorrow, ${slotDate} at ${slotTime} (IST).`,
    });
  }

  // Client In-App
  if (session.client) {
    await sendInApp({
      recipient: session.client,
      recipientModel: 'User',
      recipientRole: 'client',
      type: 'reminder_24h',
      title: 'Session Reminder: Tomorrow',
      message: `Your session with ${therapist?.name || 'your therapist'} is scheduled for tomorrow at ${slotTime}.`,
      data: { sessionId: session._id },
    });
  }

  // Therapist In-App
  if (therapist) {
    await sendInApp({
      recipient: therapist._id || therapist,
      recipientModel: 'Therapist',
      recipientRole: 'therapist',
      type: 'reminder_24h',
      title: 'Upcoming Session Tomorrow',
      message: `Session with ${clientName} tomorrow at ${slotTime}.`,
      data: { sessionId: session._id },
    });
  }
};

/**
 * Triggered after a session is marked completed.
 */
const notifySessionCompleted = async (session) => {
  if (!session) return;

  const therapist = session.therapist;
  const clientName = session.clientDetails?.name || 'Client';
  const clientEmail = session.clientDetails?.email;
  const clientPhone = session.clientDetails?.phone;

  if (clientEmail) {
    await sendEmail({
      to: clientEmail,
      subject: `Session Completed – Check Your Takeaways & Next Steps`,
      html: `
        <h2>Thank You for Today's Session</h2>
        <p>Dear ${clientName},</p>
        <p>Your session with <strong>${therapist?.name || 'your therapist'}</strong> is marked as completed.</p>
        <p>You can log into your Unfazed portal to review any notes or homework exercises your therapist has shared with you.</p>
      `,
    });
  }

  if (clientPhone) {
    await sendWhatsApp({
      to: clientPhone,
      templateName: 'session_followup',
      message: `Hi ${clientName}, thank you for attending today's session with ${therapist?.name || 'your therapist'}. Check your portal for shared session takeaways!`,
    });
  }

  if (session.client) {
    await sendInApp({
      recipient: session.client,
      recipientModel: 'User',
      recipientRole: 'client',
      type: 'session_completed',
      title: 'Session Completed',
      message: `Session completed. Review shared takeaways or book your next session.`,
      data: { sessionId: session._id },
    });
  }
};

module.exports = {
  sendEmail,
  sendWhatsApp,
  sendInApp,
  notifyBookingConfirmed,
  notifyBookingCancelled,
  notify24HourReminder,
  notifySessionCompleted,
};
