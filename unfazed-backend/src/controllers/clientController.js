const Client = require('../models/Client');
const Session = require('../models/Session');
const Therapist = require('../models/Therapist');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const crypto = require('crypto');
const { canAccess } = require('../services/entitlementService');

// Standard digital informed consent text version 1.0
const CONSENT_TEXT_V1 = `
UNFAZED TELEHEALTH & THERAPY INFORMED CONSENT AGREEMENT (v1.0)

1. Confidentiality: All sessions, clinical notes, and communications are strictly confidential under the Indian Mental Healthcare Act, 2017. Information will not be disclosed without your written consent, except in life-threatening emergencies, suspected abuse of minors/vulnerable adults, or upon formal court subpoena.
2. Telehealth Services: Sessions may be conducted via encrypted video/audio links. You are responsible for ensuring a private, quiet space with stable internet access.
3. Cancellation & Rescheduling: Sessions cancelled or rescheduled within the therapist's designated cancellation window may be subject to cancellation charges.
4. Emergency Protocol: Online therapy is not a 24/7 crisis hotline. In the event of an acute mental health crisis or suicidal ideation, please immediately contact the National Mental Health Helpline (KIRAN at 1800-599-0019), Vandrevala Foundation (9999 666 555), or visit your nearest hospital emergency room.
5. Voluntary Participation: Therapy is a collaborative, voluntary process. You retain the right to ask questions, discuss treatment goals, or terminate sessions at any point.

By checking "I Accept the Informed Consent & Practice Policies", you electronically sign and confirm your agreement to these terms.
`.trim();

/**
 * GET /api/clients
 * Lists all clients for the authenticated therapist with search, sort, filter, and pagination.
 */
const listClients = asyncHandler(async (req, res) => {
  const {
    search = '',
    status = 'active',
    intakeStatus = 'all',
    sortBy = 'createdAt',
    order = 'desc',
    page = 1,
    limit = 10,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
  const skip = (pageNum - 1) * limitNum;

  // Strict ownership check: ALWAYS scope to the authenticated therapist
  const filter = { therapist: req.user._id };

  if (status && status !== 'all') {
    filter.status = status;
  }

  if (intakeStatus && intakeStatus !== 'all') {
    filter.intakeStatus = intakeStatus;
  }

  if (search.trim()) {
    const searchRegex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { name: searchRegex },
      { email: searchRegex },
      { phone: searchRegex },
    ];
  }

  const sortDirection = order === 'asc' ? 1 : -1;
  const sortOptions = {};
  sortOptions[sortBy] = sortDirection;

  const [clients, total] = await Promise.all([
    Client.find(filter)
      .sort(sortOptions)
      .skip(skip)
      .limit(limitNum)
      .select('-intakeForm.medicalHistory -intakeForm.presentingConcerns.description'), // lighter payload for list
    Client.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Clients retrieved successfully',
    data: { clients },
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

/**
 * GET /api/clients/:id
 * Retrieves full client profile with intake data, consent audit record, and complete session history.
 */
const getClientById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Strict ownership check: Must belong to req.user._id
  const client = await Client.findOne({ _id: id, therapist: req.user._id });

  if (!client) {
    return sendError(res, { statusCode: 404, message: 'Client record not found' });
  }

  // Fetch full session history for this client
  const sessions = await Session.find({
    therapist: req.user._id,
    $or: [{ clientRecord: client._id }, { 'clientDetails.email': client.email }],
  }).sort({ slotStart: -1 });

  // Placeholder payment history (populated in Module 4)
  const paymentsPlaceholder = {
    totalRevenue: 0,
    currency: 'INR',
    pendingPaymentsCount: sessions.filter((s) => s.paymentStatus === 'pending').length,
    moduleNotice: 'Payment integration and automated invoicing will be active in Module 4.',
  };

  return sendSuccess(res, {
    message: 'Client profile retrieved',
    data: {
      client,
      sessions,
      payments: paymentsPlaceholder,
    },
  });
});

/**
 * PUT /api/clients/:id
 * Updates client details, status, or therapist notes.
 */
const updateClient = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, phone, status, notes } = req.body;

  // Strict ownership check
  const client = await Client.findOne({ _id: id, therapist: req.user._id });

  if (!client) {
    return sendError(res, { statusCode: 404, message: 'Client record not found' });
  }

  if (name !== undefined) client.name = name.trim();
  if (phone !== undefined) client.phone = phone.trim();
  if (status !== undefined) client.status = status;
  if (notes !== undefined) client.notes = notes;

  await client.save();

  return sendSuccess(res, {
    message: 'Client updated successfully',
    data: { client },
  });
});

/**
 * PATCH /api/clients/:id/archive
 * Sets client status to archived.
 */
const archiveClient = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Strict ownership check
  const client = await Client.findOne({ _id: id, therapist: req.user._id });

  if (!client) {
    return sendError(res, { statusCode: 404, message: 'Client record not found' });
  }

  client.status = 'archived';
  await client.save();

  return sendSuccess(res, {
    message: 'Client archived successfully',
    data: { client },
  });
});

/**
 * POST /api/clients/:id/resend-intake
 * Generates and returns a fresh intake token link for the client.
 */
const resendIntakeLink = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // Strict ownership check
  const client = await Client.findOne({ _id: id, therapist: req.user._id });

  if (!client) {
    return sendError(res, { statusCode: 404, message: 'Client record not found' });
  }

  client.intakeToken = crypto.randomBytes(32).toString('hex');
  client.intakeTokenExpiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
  await client.save();

  return sendSuccess(res, {
    message: 'Fresh intake link generated successfully',
    data: {
      intakeToken: client.intakeToken,
      intakeUrl: `/intake/${client.intakeToken}`,
    },
  });
});

/**
 * GET /api/clients/intake/:token
 * Public/Tokenized: Retrieves intake form requirements and consent agreement for the client.
 */
const getIntakeByToken = asyncHandler(async (req, res) => {
  const { token } = req.params;

  if (!token) {
    return sendError(res, { statusCode: 400, message: 'Intake token is required' });
  }

  const client = await Client.findOne({ intakeToken: token }).populate(
    'therapist',
    'name slug profilePhoto specialization city'
  );

  if (!client) {
    return sendError(res, {
      statusCode: 404,
      message: 'Intake link is invalid or has already been completed.',
    });
  }

  if (client.intakeTokenExpiresAt && new Date() > client.intakeTokenExpiresAt) {
    return sendError(res, {
      statusCode: 410,
      message: 'This intake link has expired. Please contact your therapist to request a new link.',
    });
  }

  return sendSuccess(res, {
    message: 'Intake form loaded',
    data: {
      client: {
        _id: client._id,
        name: client.name,
        email: client.email,
        phone: client.phone,
        intakeStatus: client.intakeStatus,
        intakeForm: client.intakeForm,
      },
      therapist: client.therapist,
      consentText: CONSENT_TEXT_V1,
      consentVersion: 'v1.0',
    },
  });
});

/**
 * POST /api/clients/intake/:token
 * Public/Tokenized: Submits clinical intake data and digital informed consent.
 * Captures timestamp, IP address, user agent, and un-gates confirmed sessions.
 */
const submitIntakeAndConsent = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { intakeForm, consentAccepted } = req.body;

  if (!token) {
    return sendError(res, { statusCode: 400, message: 'Intake token is required' });
  }

  if (!consentAccepted) {
    return sendError(res, {
      statusCode: 422,
      message: 'You must accept the Informed Consent Agreement to complete your registration.',
    });
  }

  const client = await Client.findOne({ intakeToken: token });

  if (!client) {
    return sendError(res, {
      statusCode: 404,
      message: 'Intake link is invalid or has already been used.',
    });
  }

  // Extract client IP and User-Agent for legal digital consent audit trail
  const ipAddress =
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    req.ip ||
    '127.0.0.1';
  const userAgent = req.headers['user-agent'] || 'Unknown Client Browser';

  // 1. Update Client intakeForm and consent
  client.intakeForm = {
    personal: intakeForm?.personal || {},
    emergencyContact: intakeForm?.emergencyContact || {},
    presentingConcerns: intakeForm?.presentingConcerns || {},
    medicalHistory: intakeForm?.medicalHistory || {},
    preferences: intakeForm?.preferences || {},
    completedAt: new Date(),
  };

  client.consent = {
    accepted: true,
    acceptedAt: new Date(),
    consentVersion: 'v1.0',
    ipAddress,
    userAgent,
    consentText: CONSENT_TEXT_V1,
  };

  client.intakeStatus = 'completed';
  client.intakeToken = null; // Invalidate one-time token after submission
  client.intakeTokenExpiresAt = null;

  await client.save();

  // 2. UN-GATE ALL SESSIONS FOR THIS CLIENT & THERAPIST
  await Session.updateMany(
    {
      therapist: client.therapist,
      $or: [{ clientRecord: client._id }, { 'clientDetails.email': client.email }],
    },
    {
      $set: {
        intakeCompleted: true,
        isGated: false,
      },
    }
  );

  return sendSuccess(res, {
    message: 'Intake form and consent submitted successfully. Your therapy session is now fully confirmed!',
    data: {
      client: {
        _id: client._id,
        name: client.name,
        email: client.email,
        intakeStatus: client.intakeStatus,
        consentAcceptedAt: client.consent.acceptedAt,
      },
    },
  });
});

/**
 * POST /api/clients
 * Manually adds a new client profile under the authenticated therapist.
 * Gated by activeClientLimit entitlement.
 */
const createClient = asyncHandler(async (req, res) => {
  const { name, email, phone, notes } = req.body;

  if (!name || !email || !phone) {
    return sendError(res, { statusCode: 422, message: 'Name, email, and phone are required' });
  }

  // Centralized Entitlement Check
  const access = await canAccess(req.user._id, 'clients:create');
  if (!access.allowed) {
    return sendError(res, {
      statusCode: 403,
      message: access.reason || 'Client limit reached for your subscription tier.',
      upgradeRequired: true,
      entitlement: access,
    });
  }

  const existing = await Client.findOne({ therapist: req.user._id, email: email.toLowerCase().trim() });
  if (existing) {
    return sendError(res, { statusCode: 409, message: 'A client with this email already exists in your practice.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const tokenExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const client = await Client.create({
    therapist: req.user._id,
    name: name.trim(),
    email: email.toLowerCase().trim(),
    phone: phone.trim(),
    notes: notes || '',
    status: 'active',
    intakeStatus: 'pending',
    intakeToken: token,
    intakeTokenExpiresAt: tokenExpiry,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Client profile created successfully',
    data: { client },
  });
});

module.exports = {
  createClient,
  listClients,
  getClientById,
  updateClient,
  archiveClient,
  resendIntakeLink,
  getIntakeByToken,
  submitIntakeAndConsent,
  CONSENT_TEXT_V1,
};
