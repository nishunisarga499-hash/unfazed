const Availability = require('../models/Availability');
const Session = require('../models/Session');
const Therapist = require('../models/Therapist');
const User = require('../models/User');
const Client = require('../models/Client');
const Waitlist = require('../models/Waitlist');
const { generateAvailableSlots } = require('../services/slotService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { slugify } = require('../utils/slugify');
const { addDays, parseISO, differenceInHours } = require('date-fns');
const crypto = require('crypto');
const {
  notifyBookingConfirmed,
  notifyBookingCancelled,
  notifySessionCompleted,
} = require('../services/notificationService');
const { canAccess } = require('../services/entitlementService');

/**
 * GET /api/scheduling/availability
 * Retrieves the availability settings for the logged-in therapist.
 */
const getAvailability = asyncHandler(async (req, res) => {
  let availability = await Availability.findOne({ therapist: req.user._id });

  if (!availability) {
    // Initialize default schedule
    availability = await Availability.create({
      therapist: req.user._id,
      timezone: req.user.timezone || 'Asia/Kolkata',
    });
  }

  return sendSuccess(res, {
    message: 'Availability settings fetched',
    data: { availability },
  });
});

/**
 * PUT /api/scheduling/availability
 * Updates weekly schedule, timezone, buffer time, and cancellation rules.
 */
const updateAvailability = asyncHandler(async (req, res) => {
  const { weeklySchedule, timezone, bufferTimeMinutes, cancellationWindowHours } = req.body;

  // Validate timeRanges for active days
  if (Array.isArray(weeklySchedule)) {
    for (const day of weeklySchedule) {
      if (day.isActive && Array.isArray(day.timeRanges)) {
        for (const range of day.timeRanges) {
          if (!range.start || !range.end) {
            return sendError(res, {
              statusCode: 422,
              message: 'Each active time range must contain both start and end times',
            });
          }
          if (range.start >= range.end) {
            return sendError(res, {
              statusCode: 422,
              message: `Invalid range ${range.start} - ${range.end}: Start time must be before end time`,
            });
          }
        }
      }
    }
  }

  const updates = {};
  if (weeklySchedule !== undefined) updates.weeklySchedule = weeklySchedule;
  if (timezone !== undefined) updates.timezone = timezone;
  if (bufferTimeMinutes !== undefined) updates.bufferTimeMinutes = Number(bufferTimeMinutes);
  if (cancellationWindowHours !== undefined) {
    updates.cancellationWindowHours = Number(cancellationWindowHours);
  }

  const availability = await Availability.findOneAndUpdate(
    { therapist: req.user._id },
    { $set: updates },
    { new: true, upsert: true, runValidators: true }
  );

  return sendSuccess(res, {
    message: 'Availability schedule updated successfully',
    data: { availability },
  });
});

/**
 * POST /api/scheduling/blocked-dates
 * Adds a blocked date or multi-day range to therapist availability.
 */
const addBlockedDate = asyncHandler(async (req, res) => {
  const { startDate, endDate, reason, isFullDay = true } = req.body;

  if (!startDate || !endDate) {
    return sendError(res, { statusCode: 422, message: 'Please provide both startDate and endDate' });
  }

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (start > end) {
    return sendError(res, { statusCode: 422, message: 'startDate cannot be after endDate' });
  }

  let availability = await Availability.findOne({ therapist: req.user._id });
  if (!availability) {
    availability = await Availability.create({ therapist: req.user._id });
  }

  availability.blockedDates.push({
    startDate: start,
    endDate: end,
    reason: reason || 'Unavailable',
    isFullDay,
  });

  await availability.save();

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Blocked date range added successfully',
    data: { blockedDates: availability.blockedDates },
  });
});

/**
 * DELETE /api/scheduling/blocked-dates/:id
 * Removes a previously blocked date range.
 */
const removeBlockedDate = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const availability = await Availability.findOne({ therapist: req.user._id });
  if (!availability) {
    return sendError(res, { statusCode: 404, message: 'Availability record not found' });
  }

  availability.blockedDates = availability.blockedDates.filter(
    (b) => b._id.toString() !== id
  );

  await availability.save();

  return sendSuccess(res, {
    message: 'Blocked date removed successfully',
    data: { blockedDates: availability.blockedDates },
  });
});

/**
 * GET /api/scheduling/public/:slug/slots
 * Public endpoint: Returns generated available slots for a therapist across a date range.
 */
const getPublicSlots = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const formattedSlug = slugify(slug);
  const cleanSlug = formattedSlug.replace(/^dr-/, '');

  const therapist = await Therapist.findOne({
    $or: [
      { slug: formattedSlug },
      { slug: cleanSlug },
      { slug: `dr-${cleanSlug}` },
    ],
    isActive: true,
  });

  if (!therapist) {
    return sendError(res, { statusCode: 404, message: 'Therapist not found' });
  }

  const startDate = req.query.startDate || new Date().toISOString().split('T')[0];
  const endDate =
    req.query.endDate || addDays(parseISO(startDate), 7).toISOString().split('T')[0];
  const duration = parseInt(req.query.duration, 10) || 50;

  const slotsData = await generateAvailableSlots({
    therapistId: therapist._id,
    startDate,
    endDate,
    durationMinutes: duration,
  });

  const days = Object.entries(slotsData.slotsByDate || {}).map(([date, slots]) => ({
    date,
    slots,
    availableCount: slots.filter((s) => s.isAvailable).length,
  }));

  return sendSuccess(res, {
    message: 'Available appointment slots generated',
    data: {
      therapist: {
        _id: therapist._id,
        name: therapist.name,
        slug: therapist.slug,
        services: therapist.services,
      },
      days,
      ...slotsData,
    },
  });
});

/**
 * POST /api/scheduling/book
 * Books an appointment slot for a client.
 * Enforces race condition handling & double-booking prevention.
 */
const bookSlot = asyncHandler(async (req, res) => {
  const {
    therapistId,
    slug,
    slotStart,
    slotEnd,
    service,
    clientDetails,
    advancePaymentRequired = false,
  } = req.body;

  if (!slotStart || !slotEnd) {
    return sendError(res, { statusCode: 422, message: 'slotStart and slotEnd are required' });
  }
  if (!clientDetails || !clientDetails.name || !clientDetails.email || !clientDetails.phone) {
    return sendError(res, {
      statusCode: 422,
      message: 'Client name, email, and phone number are required for booking',
    });
  }

  // Resolve therapist
  let therapist;
  if (therapistId) {
    therapist = await Therapist.findById(therapistId);
  } else if (slug) {
    const candidate = slugify(slug);
    const clean = candidate.replace(/^dr-/, '');
    therapist = await Therapist.findOne({
      $or: [{ slug: candidate }, { slug: clean }, { slug: `dr-${clean}` }],
    });
  }

  if (!therapist || !therapist.isActive) {
    return sendError(res, { statusCode: 404, message: 'Therapist not found' });
  }

  const start = new Date(slotStart);
  const end = new Date(slotEnd);

  if (start >= end) {
    return sendError(res, { statusCode: 422, message: 'slotStart must be before slotEnd' });
  }

  if (start < new Date()) {
    return sendError(res, { statusCode: 422, message: 'Cannot book appointment in the past' });
  }

  // ── PREVENT DOUBLE BOOKING: Check Interval Overlap ──────────────────────────
  // Check if any active session exists where: startA < endB && endA > startB
  const overlappingSession = await Session.findOne({
    therapist: therapist._id,
    status: { $ne: 'cancelled' },
    slotStart: { $lt: end },
    slotEnd: { $gt: start },
  });

  if (overlappingSession) {
    return sendError(res, {
      statusCode: 409,
      message: 'This slot is no longer available. It was already booked by another client.',
    });
  }

  // Link or create client in User model for Module 3 continuity
  let clientUser = await User.findOne({ email: clientDetails.email.toLowerCase().trim() });
  if (!clientUser) {
    try {
      clientUser = await User.create({
        name: clientDetails.name.trim(),
        email: clientDetails.email.toLowerCase().trim(),
        phone: clientDetails.phone.trim(),
        role: 'client',
        password: `Guest_${Date.now()}_Unfazed123`,
      });
    } catch {
      // If user creation fails, booking proceeds as guest
    }
  }

  // ── Client CRM Integration (Module 3) ──────────────────────────────────────
  let clientRecord = await Client.findOne({
    therapist: therapist._id,
    email: clientDetails.email.toLowerCase().trim(),
  });

  const generatedToken = crypto.randomBytes(32).toString('hex');
  const tokenExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days valid

  if (!clientRecord) {
    const clientAccess = await canAccess(therapist._id, 'clients:create');
    if (!clientAccess.allowed) {
      return sendError(res, {
        statusCode: 403,
        message: clientAccess.reason || 'Client limit reached for this therapist’s subscription tier.',
        upgradeRequired: true,
        entitlement: clientAccess,
      });
    }

    clientRecord = await Client.create({
      therapist: therapist._id,
      user: clientUser ? clientUser._id : null,
      name: clientDetails.name.trim(),
      email: clientDetails.email.toLowerCase().trim(),
      phone: clientDetails.phone.trim(),
      status: 'active',
      intakeStatus: 'pending',
      intakeToken: generatedToken,
      intakeTokenExpiresAt: tokenExpiry,
      totalSessions: 1,
      lastSessionDate: start,
    });
  } else {
    clientRecord.totalSessions = (clientRecord.totalSessions || 0) + 1;
    clientRecord.lastSessionDate = start;
    if (clientRecord.intakeStatus === 'pending' && !clientRecord.intakeToken) {
      clientRecord.intakeToken = generatedToken;
      clientRecord.intakeTokenExpiresAt = tokenExpiry;
    }
    await clientRecord.save();
  }

  const isIntakeComplete = clientRecord.intakeStatus === 'completed';

  // ── ATOMIC INSERT WITH UNIQUE COMPOUND INDEX ────────────────────────────────
  let session;
  try {
    session = await Session.create({
      therapist: therapist._id,
      client: clientUser ? clientUser._id : null,
      clientRecord: clientRecord._id,
      clientDetails: {
        name: clientDetails.name.trim(),
        email: clientDetails.email.toLowerCase().trim(),
        phone: clientDetails.phone.trim(),
        notes: clientDetails.notes || '',
      },
      service: {
        name: service?.name || 'Individual Therapy Consultation',
        duration: service?.duration || 50,
        price: service?.price || 1500,
      },
      slotStart: start,
      slotEnd: end,
      timezone: therapist.timezone || 'Asia/Kolkata',
      status: advancePaymentRequired ? 'pending' : 'confirmed',
      paymentStatus: 'pending',
      intakeCompleted: isIntakeComplete,
      isGated: !isIntakeComplete,
    });
  } catch (err) {
    // Duplicate key error code 11000 from MongoDB unique compound index
    if (err.code === 11000) {
      return sendError(res, {
        statusCode: 409,
        message: 'This slot is no longer available. It was just booked by another client.',
      });
    }
    throw err;
  }

  // Multi-channel booking confirmation notification
  if (session.status === 'confirmed') {
    const sessionObj = typeof session.toObject === 'function' ? session.toObject() : session;
    notifyBookingConfirmed({
      ...sessionObj,
      therapist,
    }).catch((notifErr) => console.error('Notification error on booking:', notifErr.message));
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Appointment booked successfully!',
    data: {
      session,
      client: {
        _id: clientRecord._id,
        name: clientRecord.name,
        email: clientRecord.email,
        intakeStatus: clientRecord.intakeStatus,
        intakeToken: clientRecord.intakeToken,
        intakeUrl: !isIntakeComplete ? `/intake/${clientRecord.intakeToken}` : null,
      },
      therapist: {
        name: therapist.name,
        slug: therapist.slug,
        city: therapist.city,
      },
    },
  });
});

/**
 * GET /api/scheduling/sessions
 * Lists sessions for the authenticated therapist (with optional status & date filters).
 */
const listSessions = asyncHandler(async (req, res) => {
  const query = { therapist: req.user._id };

  if (req.query.status) {
    query.status = req.query.status;
  }
  if (req.query.startDate && req.query.endDate) {
    query.slotStart = {
      $gte: new Date(req.query.startDate),
      $lte: new Date(req.query.endDate),
    };
  }

  const sessions = await Session.find(query)
    .sort({ slotStart: 1 })
    .populate('client', 'name email phone avatar');

  return sendSuccess(res, {
    message: 'Sessions retrieved',
    data: { sessions },
  });
});

/**
 * GET /api/scheduling/sessions/:id
 * Fetches a single session by ID.
 */
const getSessionById = asyncHandler(async (req, res) => {
  const session = await Session.findById(req.params.id)
    .populate('therapist', 'name slug email phone city')
    .populate('client', 'name email phone')
    .populate('clientRecord', 'intakeStatus intakeToken');

  if (!session) {
    return sendError(res, { statusCode: 404, message: 'Session not found' });
  }

  // Look up captured payment for session if any
  const Payment = require('../models/Payment');
  const payment = await Payment.findOne({ session: session._id, status: 'captured' });

  return sendSuccess(res, {
    message: 'Session retrieved',
    data: { session, payment },
  });
});

/**
 * PATCH /api/scheduling/sessions/:id/reschedule
 * Reschedules an existing session to a new slot with overlap check.
 */
const rescheduleSession = asyncHandler(async (req, res) => {
  const { slotStart, slotEnd, reason } = req.body;

  if (!slotStart || !slotEnd) {
    return sendError(res, { statusCode: 422, message: 'New slotStart and slotEnd are required' });
  }

  const session = await Session.findById(req.params.id);
  if (!session) {
    return sendError(res, { statusCode: 404, message: 'Session not found' });
  }

  if (session.status === 'cancelled') {
    return sendError(res, { statusCode: 400, message: 'Cannot reschedule a cancelled session' });
  }

  const newStart = new Date(slotStart);
  const newEnd = new Date(slotEnd);

  if (newStart < new Date()) {
    return sendError(res, { statusCode: 422, message: 'Cannot reschedule to a past time' });
  }

  // Check overlap excluding this current session
  const overlap = await Session.findOne({
    therapist: session.therapist,
    _id: { $ne: session._id },
    status: { $ne: 'cancelled' },
    slotStart: { $lt: newEnd },
    slotEnd: { $gt: newStart },
  });

  if (overlap) {
    return sendError(res, {
      statusCode: 409,
      message: 'The requested new slot is not available.',
    });
  }

  const oldSlotStart = session.slotStart;
  session.slotStart = newStart;
  session.slotEnd = newEnd;
  session.notes = reason ? `${session.notes ? session.notes + '\n' : ''}Rescheduled: ${reason}` : session.notes;
  await session.save();

  // If the old slot now opened up, check waitlist for the old slot
  checkAndOfferWaitlistSlot(session.therapist, oldSlotStart);

  return sendSuccess(res, {
    message: 'Session rescheduled successfully',
    data: { session },
  });
});

/**
 * PATCH /api/scheduling/sessions/:id/cancel
 * Cancels a session and offers the newly opened slot to waitlisted clients.
 */
const cancelSession = asyncHandler(async (req, res) => {
  const { cancellationReason } = req.body;
  const session = await Session.findById(req.params.id);

  if (!session) {
    return sendError(res, { statusCode: 404, message: 'Session not found' });
  }

  if (session.status === 'cancelled') {
    return sendError(res, { statusCode: 400, message: 'Session is already cancelled' });
  }

  // Determine who cancelled
  const isTherapist = req.user && req.user._id.toString() === session.therapist.toString();
  const cancelledBy = isTherapist ? 'therapist' : 'client';

  // If cancelled by client, verify cancellation window rules
  if (!isTherapist) {
    const availability = await Availability.findOne({ therapist: session.therapist });
    const windowHours = availability?.cancellationWindowHours || 24;
    const hoursUntilSession = differenceInHours(new Date(session.slotStart), new Date());

    if (hoursUntilSession < windowHours) {
      return sendError(res, {
        statusCode: 400,
        message: `Sessions can only be cancelled at least ${windowHours} hours before the appointment time. Please contact the therapist directly.`,
      });
    }
  }

  session.status = 'cancelled';
  session.cancelledBy = cancelledBy;
  session.cancellationReason = cancellationReason || 'Cancelled by user';
  session.cancelledAt = new Date();
  await session.save();

  // Multi-channel notification for cancellation
  let populatedCancelSession = session;
  try {
    const query = Session.findById(session._id);
    if (query && typeof query.populate === 'function') {
      populatedCancelSession = await query.populate('therapist', 'name email phone');
    }
  } catch {
    populatedCancelSession = session;
  }
  notifyBookingCancelled(populatedCancelSession || session, cancelledBy, cancellationReason).catch((err) =>
    console.error('Notification error on cancel:', err.message)
  );

  // Check waitlist and offer slot to next in queue
  checkAndOfferWaitlistSlot(session.therapist, session.slotStart);

  return sendSuccess(res, {
    message: 'Session cancelled successfully',
    data: { session },
  });
});

/**
 * PATCH /api/scheduling/sessions/:id/complete
 * Marks a session as completed and sends post-session follow-up notification.
 */
const completeSession = asyncHandler(async (req, res) => {
  const session = await Session.findById(req.params.id).populate('therapist', 'name email phone');

  if (!session) {
    return sendError(res, { statusCode: 404, message: 'Session not found' });
  }

  // Therapist ownership check
  if (req.user && session.therapist && session.therapist._id.toString() !== req.user._id.toString()) {
    return sendError(res, { statusCode: 403, message: 'Not authorized to mark this session completed' });
  }

  session.status = 'completed';
  session.completedAt = new Date();
  await session.save();

  // Multi-channel post-session follow-up notification
  notifySessionCompleted(session).catch((err) =>
    console.error('Notification error on complete:', err.message)
  );

  return sendSuccess(res, {
    message: 'Session marked as completed',
    data: { session },
  });
});

/**
 * Helper: Automatically offers an opened slot to the next waitlisted client.
 */
const checkAndOfferWaitlistSlot = async (therapistId, slotStart) => {
  try {
    const nextWaitlistEntry = await Waitlist.findOne({
      therapist: therapistId,
      slotStart,
      status: 'waiting',
    }).sort({ createdAt: 1 });

    if (nextWaitlistEntry) {
      nextWaitlistEntry.status = 'offered';
      nextWaitlistEntry.offeredAt = new Date();
      nextWaitlistEntry.offerExpiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000); // 2h offer window
      await nextWaitlistEntry.save();
    }
  } catch (err) {
    console.error('Waitlist trigger error:', err.message);
  }
};

/**
 * POST /api/scheduling/waitlist
 * Adds a client to the waitlist for a taken slot.
 */
const joinWaitlist = asyncHandler(async (req, res) => {
  const { therapistId, slug, slotStart, slotEnd, clientDetails, service } = req.body;

  let therapist;
  if (therapistId) {
    therapist = await Therapist.findById(therapistId);
  } else if (slug) {
    const candidate = slugify(slug);
    const clean = candidate.replace(/^dr-/, '');
    therapist = await Therapist.findOne({
      $or: [{ slug: candidate }, { slug: clean }, { slug: `dr-${clean}` }],
    });
  }

  if (!therapist) {
    return sendError(res, { statusCode: 404, message: 'Therapist not found' });
  }

  if (!clientDetails?.name || !clientDetails?.email || !clientDetails?.phone) {
    return sendError(res, { statusCode: 422, message: 'Client name, email, and phone are required' });
  }

  const waitlistEntry = await Waitlist.create({
    therapist: therapist._id,
    slotStart: new Date(slotStart),
    slotEnd: new Date(slotEnd),
    clientDetails,
    service: service || { name: 'Individual Consultation', duration: 50, price: 1500 },
    status: 'waiting',
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'You have been added to the waitlist for this slot. We will notify you if it opens up.',
    data: { waitlistEntry },
  });
});

/**
 * GET /api/scheduling/waitlist
 * Therapist views all waitlisted entries.
 */
const getWaitlist = asyncHandler(async (req, res) => {
  const waitlist = await Waitlist.find({ therapist: req.user._id })
    .sort({ slotStart: 1, createdAt: 1 });

  return sendSuccess(res, {
    message: 'Waitlist retrieved',
    data: { waitlist },
  });
});

module.exports = {
  getAvailability,
  updateAvailability,
  addBlockedDate,
  removeBlockedDate,
  getPublicSlots,
  bookSlot,
  listSessions,
  getSessionById,
  rescheduleSession,
  cancelSession,
  completeSession,
  joinWaitlist,
  getWaitlist,
};
