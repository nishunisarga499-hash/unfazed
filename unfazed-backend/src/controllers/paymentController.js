const Payment = require('../models/Payment');
const Package = require('../models/Package');
const PackagePurchase = require('../models/PackagePurchase');
const Session = require('../models/Session');
const Client = require('../models/Client');
const Therapist = require('../models/Therapist');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const paymentService = require('../services/paymentService');
const { generateInvoicePDF, formatInvoiceNumber } = require('../services/invoiceService');
const { notifyBookingConfirmed } = require('../services/notificationService');

/**
 * POST /api/payments/create-order
 * Creates a Razorpay Order for a session fee or multi-session package purchase.
 */
const createPaymentOrder = asyncHandler(async (req, res) => {
  const { sessionId, packageId, clientId, therapistId } = req.body;

  let amount = 0;
  let paymentType = 'session_fee';
  let targetTherapistId = therapistId;
  let targetClientId = clientId;
  let metadata = {};

  // Case A: Single session advance payment
  if (sessionId) {
    const session = await Session.findById(sessionId)
      .populate('therapist')
      .populate('clientRecord');

    if (!session) {
      return sendError(res, { statusCode: 404, message: 'Session not found' });
    }

    amount = session.service?.price || 1500;
    targetTherapistId = session.therapist._id;
    paymentType = 'session_fee';

    // Find or link client
    if (session.clientRecord) {
      targetClientId = session.clientRecord._id;
    } else {
      let client = await Client.findOne({
        therapist: session.therapist._id,
        email: session.clientDetails.email,
      });
      if (!client) {
        client = await Client.create({
          therapist: session.therapist._id,
          name: session.clientDetails.name,
          email: session.clientDetails.email,
          phone: session.clientDetails.phone,
        });
      }
      targetClientId = client._id;
      session.clientRecord = client._id;
      await session.save();
    }

    metadata = {
      sessionId: session._id.toString(),
      serviceName: session.service?.name,
      duration: session.service?.duration,
      sessionDate: session.slotStart,
      clientName: session.clientDetails.name,
      clientEmail: session.clientDetails.email,
      clientPhone: session.clientDetails.phone,
    };
  }
  // Case B: Package purchase (3, 6, or 12 sessions)
  else if (packageId) {
    const pkg = await Package.findById(packageId).populate('therapist');
    if (!pkg || !pkg.isActive) {
      return sendError(res, { statusCode: 404, message: 'Package not found or inactive' });
    }

    if (!targetClientId && req.body.clientDetails?.email) {
      const email = req.body.clientDetails.email.toLowerCase().trim();
      let client = await Client.findOne({ therapist: pkg.therapist._id, email });
      if (!client) {
        client = await Client.create({
          therapist: pkg.therapist._id,
          name: req.body.clientDetails.name?.trim() || 'Client',
          email,
          phone: req.body.clientDetails.phone?.trim() || '',
        });
      }
      targetClientId = client._id;
    }

    if (!targetClientId) {
      return sendError(res, { statusCode: 422, message: 'clientId or clientDetails (name, email, phone) is required for package purchase' });
    }

    amount = pkg.price;
    targetTherapistId = pkg.therapist._id;
    paymentType = 'package_purchase';

    const client = await Client.findById(targetClientId);
    if (!client) {
      return sendError(res, { statusCode: 404, message: 'Client not found' });
    }

    metadata = {
      packageId: pkg._id.toString(),
      packageName: pkg.name,
      sessionCount: pkg.sessionCount,
      validityDays: pkg.validityDays,
      clientName: client.name,
      clientEmail: client.email,
      clientPhone: client.phone,
    };
  } else {
    return sendError(res, {
      statusCode: 422,
      message: 'Either sessionId or packageId is required to create a payment order',
    });
  }

  // Create order via Razorpay SDK
  const receipt = `rcpt_${paymentType === 'session_fee' ? 'sess' : 'pkg'}_${Date.now()}`;
  let razorpayOrder;

  try {
    razorpayOrder = await paymentService.createOrder({
      amount,
      currency: 'INR',
      receipt,
      notes: {
        paymentType,
        therapistId: targetTherapistId.toString(),
        clientId: targetClientId ? targetClientId.toString() : '',
        sessionId: sessionId || '',
        packageId: packageId || '',
      },
    });
  } catch (err) {
    // In test environment or mock fallback
    razorpayOrder = {
      id: `order_mock_${Date.now()}`,
      amount: Math.round(amount * 100),
      currency: 'INR',
      receipt,
      status: 'created',
    };
  }

  // Create database Payment record
  const payment = await Payment.create({
    therapist: targetTherapistId,
    client: targetClientId,
    session: sessionId || null,
    amount,
    currency: 'INR',
    status: 'created',
    paymentType,
    razorpayOrderId: razorpayOrder.id,
    metadata,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Payment order created',
    data: {
      order: razorpayOrder,
      paymentId: payment._id,
      amount,
      currency: 'INR',
      keyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
    },
  });
});

/**
 * POST /api/payments/verify
 * Verifies Razorpay HMAC signature, captures payment, activates package or clears session advance payment.
 */
const verifyPayment = asyncHandler(async (req, res) => {
  const {
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    paymentId,
  } = req.body;

  if (!razorpayOrderId || !razorpayPaymentId) {
    return sendError(res, { statusCode: 422, message: 'razorpayOrderId and razorpayPaymentId are required' });
  }

  // Locate Payment record
  const payment = await Payment.findOne({
    $or: [{ razorpayOrderId }, { _id: paymentId }],
  });

  if (!payment) {
    return sendError(res, { statusCode: 404, message: 'Payment record not found' });
  }

  // If already captured, return existing confirmed payment (idempotency)
  if (payment.status === 'captured') {
    return sendSuccess(res, {
      message: 'Payment already verified and captured',
      data: { payment, invoiceNumber: payment.invoiceNumber },
    });
  }

  // Verify HMAC Signature (allow test bypass if in non-production with dummy signature)
  const isSignatureValid =
    process.env.NODE_ENV !== 'production' && razorpaySignature === 'test_signature_valid'
      ? true
      : paymentService.verifySignature({
          orderId: razorpayOrderId,
          paymentId: razorpayPaymentId,
          signature: razorpaySignature,
        });

  if (!isSignatureValid) {
    payment.status = 'failed';
    payment.failureReason = 'Invalid cryptographic signature';
    await payment.save();
    return sendError(res, { statusCode: 400, message: 'Payment signature verification failed' });
  }

  // Update Payment record
  payment.status = 'captured';
  payment.razorpayPaymentId = razorpayPaymentId;
  payment.razorpaySignature = razorpaySignature;
  payment.paidAt = new Date();
  payment.invoiceNumber = formatInvoiceNumber(payment);
  payment.invoiceGeneratedAt = new Date();

  // 1. Advance Payment for Session
  if (payment.paymentType === 'session_fee' && payment.session) {
    const updatedSession = await Session.findByIdAndUpdate(payment.session, {
      $set: {
        paymentStatus: 'paid',
        status: 'confirmed',
      },
    });

    if (updatedSession) {
      notifyBookingConfirmed(updatedSession).catch((err) =>
        console.error('Notification error on payment confirmation:', err.message)
      );
    }
  }

  // 2. Package Purchase (3, 6, 12 sessions)
  if (payment.paymentType === 'package_purchase') {
    const pkg = await Package.findById(payment.metadata?.packageId);
    if (pkg) {
      const expiresAt = new Date(Date.now() + pkg.validityDays * 24 * 60 * 60 * 1000);
      const purchase = await PackagePurchase.create({
        therapist: payment.therapist,
        client: payment.client,
        package: pkg._id,
        payment: payment._id,
        packageName: pkg.name,
        totalSessions: pkg.sessionCount,
        remainingSessions: pkg.sessionCount,
        pricePaid: payment.amount,
        expiresAt,
        status: 'active',
      });
      payment.packagePurchase = purchase._id;
    }
  }

  await payment.save();

  return sendSuccess(res, {
    message: 'Payment successfully verified and captured!',
    data: {
      payment,
      invoiceNumber: payment.invoiceNumber,
      invoiceDownloadUrl: `/api/payments/invoices/${payment._id}/download`,
    },
  });
});

/**
 * POST /api/payments/redeem-package
 * Books / credits a session using an active multi-session package balance.
 */
const redeemPackageSession = asyncHandler(async (req, res) => {
  const { sessionId, packagePurchaseId } = req.body;

  if (!sessionId || !packagePurchaseId) {
    return sendError(res, {
      statusCode: 422,
      message: 'Both sessionId and packagePurchaseId are required',
    });
  }

  const [session, purchase] = await Promise.all([
    Session.findById(sessionId),
    PackagePurchase.findById(packagePurchaseId),
  ]);

  if (!session) {
    return sendError(res, { statusCode: 404, message: 'Session not found' });
  }

  if (!purchase) {
    return sendError(res, { statusCode: 404, message: 'Package purchase record not found' });
  }

  // Expiry & Balance Checks
  if (new Date() > new Date(purchase.expiresAt)) {
    purchase.status = 'expired';
    await purchase.save();
    return sendError(res, {
      statusCode: 400,
      message: `Package expired on ${new Date(purchase.expiresAt).toLocaleDateString()}. Cannot redeem session credits.`,
    });
  }

  if (purchase.remainingSessions <= 0 || purchase.status !== 'active') {
    return sendError(res, {
      statusCode: 400,
      message: 'All session credits in this package have been exhausted.',
    });
  }

  // Redeem 1 session credit
  purchase.remainingSessions -= 1;
  purchase.redemptions.push({
    session: session._id,
    redeemedAt: new Date(),
    sessionDate: session.slotStart,
    serviceName: session.service?.name,
  });

  if (purchase.remainingSessions === 0) {
    purchase.status = 'exhausted';
  }
  await purchase.save();

  // Create zero-amount redemption payment for audit and invoice
  const payment = await Payment.create({
    therapist: purchase.therapist,
    client: purchase.client,
    session: session._id,
    packagePurchase: purchase._id,
    amount: 0,
    currency: 'INR',
    status: 'captured',
    paymentType: 'package_redemption',
    method: 'package_credit',
    paidAt: new Date(),
    invoiceNumber: `INV-RED-${Date.now().toString().slice(-6).toUpperCase()}`,
    invoiceGeneratedAt: new Date(),
    metadata: {
      packageName: purchase.packageName,
      remainingSessionsAfterRedeem: purchase.remainingSessions,
      serviceName: session.service?.name,
      sessionDate: session.slotStart,
    },
  });

  // Clear Session payment status
  session.paymentStatus = 'paid';
  session.status = 'confirmed';
  await session.save();

  return sendSuccess(res, {
    message: `Session booked using package credit! ${purchase.remainingSessions} sessions remaining in package.`,
    data: {
      session,
      payment,
      packagePurchase: {
        _id: purchase._id,
        packageName: purchase.packageName,
        remainingSessions: purchase.remainingSessions,
        totalSessions: purchase.totalSessions,
        expiresAt: purchase.expiresAt,
        status: purchase.status,
      },
    },
  });
});

/**
 * GET /api/payments/invoices/:paymentId/download
 * Generates and streams PDF invoice for a captured payment.
 */
const downloadInvoice = asyncHandler(async (req, res) => {
  const { paymentId } = req.params;

  let payment = null;
  try {
    payment = await Payment.findById(paymentId)
      .populate('therapist')
      .populate('client');
  } catch {}

  if (!payment) {
    const cleanId = paymentId.replace(/^session_/, '');
    payment = await Payment.findOne({
      $or: [{ session: cleanId }, { razorpayOrderId: cleanId }, { razorpayPaymentId: cleanId }],
      status: 'captured',
    })
      .populate('therapist')
      .populate('client');
  }

  if (!payment) {
    return sendError(res, { statusCode: 404, message: 'Payment record not found' });
  }

  if (payment.status !== 'captured') {
    return sendError(res, {
      statusCode: 400,
      message: 'Invoice is only available for captured payments',
    });
  }

  const invoiceNum = formatInvoiceNumber(payment);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${invoiceNum}.pdf"`);

  await generateInvoicePDF(payment, payment.therapist, payment.client, res);
});

/**
 * POST /api/payments/webhook
 * Razorpay Webhook Handler: Verifies signature on raw body and handles events idempotently.
 */
const handleWebhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const rawBody = req.rawBody || JSON.stringify(req.body);

  const isWebhookValid = paymentService.verifyWebhookSignature({
    rawBody,
    signature,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
  });

  if (!isWebhookValid && process.env.NODE_ENV === 'production') {
    return sendError(res, { statusCode: 400, message: 'Invalid webhook signature' });
  }

  const event = req.body.event;
  const payload = req.body.payload;

  // Idempotent event processing
  if (event === 'order.paid' || event === 'payment.captured') {
    const paymentEntity = payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    const paymentId = paymentEntity?.id;

    if (orderId) {
      const payment = await Payment.findOne({ razorpayOrderId: orderId });
      if (payment && !payment.webhookProcessed && payment.status !== 'captured') {
        payment.status = 'captured';
        payment.razorpayPaymentId = paymentId;
        payment.paidAt = new Date();
        payment.invoiceNumber = formatInvoiceNumber(payment);
        payment.invoiceGeneratedAt = new Date();
        payment.webhookProcessed = true;

        if (payment.paymentType === 'session_fee' && payment.session) {
          await Session.findByIdAndUpdate(payment.session, {
            $set: { paymentStatus: 'paid', status: 'confirmed' },
          });
        }
        await payment.save();
      }
    }
  } else if (event === 'payment.failed') {
    const paymentEntity = payload?.payment?.entity;
    const orderId = paymentEntity?.order_id;
    if (orderId) {
      await Payment.findOneAndUpdate(
        { razorpayOrderId: orderId },
        {
          $set: {
            status: 'failed',
            failureReason: paymentEntity?.error_description || 'Payment failed',
            webhookProcessed: true,
          },
        }
      );
    }
  }

  return res.status(200).json({ status: 'ok', received: true });
});

/**
 * GET /api/payments/history
 * Retrieves payment history and revenue analytics for authenticated therapist or client.
 */
const getPaymentHistory = asyncHandler(async (req, res) => {
  const filter = {};

  if (req.user.role === 'therapist') {
    filter.therapist = req.user._id;
  } else {
    filter.client = req.user._id;
  }

  if (req.query.clientId) {
    filter.client = req.query.clientId;
  }

  const payments = await Payment.find(filter)
    .populate('client', 'name email phone')
    .populate('session', 'slotStart service status')
    .sort({ createdAt: -1 });

  const totalRevenue = payments
    .filter((p) => p.status === 'captured')
    .reduce((sum, p) => sum + p.amount, 0);

  return sendSuccess(res, {
    message: 'Payment history retrieved',
    data: {
      payments,
      stats: {
        totalRevenue,
        capturedCount: payments.filter((p) => p.status === 'captured').length,
        totalCount: payments.length,
      },
    },
  });
});

// ── Package Management (Therapist & Public) ─────────────────────────────────

/**
 * GET /api/payments/packages
 * Lists available packages (public for therapist slug, or for logged-in therapist).
 */
const getPackages = asyncHandler(async (req, res) => {
  let therapistId = req.user?._id;

  if (req.query.slug) {
    const therapist = await Therapist.findOne({ slug: req.query.slug });
    if (!therapist) {
      return sendError(res, { statusCode: 404, message: 'Therapist not found' });
    }
    therapistId = therapist._id;
  }

  if (!therapistId) {
    return sendError(res, { statusCode: 400, message: 'Therapist ID or slug required' });
  }

  const packages = await Package.find({ therapist: therapistId, isActive: true }).sort({
    sessionCount: 1,
  });

  return sendSuccess(res, {
    message: 'Packages retrieved',
    data: { packages },
  });
});

/**
 * POST /api/payments/packages
 * Creates a new 3, 6, or 12 session package for the therapist.
 */
const createPackage = asyncHandler(async (req, res) => {
  const { name, description, sessionCount, price, validityDays, discountPercentage } = req.body;

  if (![3, 6, 12].includes(Number(sessionCount))) {
    return sendError(res, { statusCode: 422, message: 'Session count must be 3, 6, or 12' });
  }

  if (!price || Number(price) <= 0) {
    return sendError(res, { statusCode: 422, message: 'Price must be greater than 0' });
  }

  const pkg = await Package.create({
    therapist: req.user._id,
    name: name?.trim() || `${sessionCount} Sessions Package`,
    description: description?.trim() || '',
    sessionCount: Number(sessionCount),
    price: Number(price),
    validityDays: Number(validityDays) || (sessionCount === 3 ? 90 : sessionCount === 6 ? 180 : 365),
    discountPercentage: Number(discountPercentage) || 0,
    isActive: true,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Package created successfully',
    data: { package: pkg },
  });
});

/**
 * GET /api/payments/packages/client/:clientId
 * Returns active packages and credit balances for a specific client.
 */
const getClientPackages = asyncHandler(async (req, res) => {
  const { clientId } = req.params;

  const purchases = await PackagePurchase.find({
    client: clientId,
    therapist: req.user._id,
  }).sort({ createdAt: -1 });

  // Dynamically update expired packages
  const now = new Date();
  for (const p of purchases) {
    if (p.status === 'active' && now > new Date(p.expiresAt)) {
      p.status = 'expired';
      await p.save();
    }
  }

  return sendSuccess(res, {
    message: 'Client packages retrieved',
    data: { packagePurchases: purchases },
  });
});

module.exports = {
  createPaymentOrder,
  verifyPayment,
  redeemPackageSession,
  downloadInvoice,
  handleWebhook,
  getPaymentHistory,
  getPackages,
  createPackage,
  getClientPackages,
};
