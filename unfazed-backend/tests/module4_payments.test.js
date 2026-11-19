const request = require('supertest');
const crypto = require('crypto');
const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const Client = require('../src/models/Client');
const Session = require('../src/models/Session');
const Payment = require('../src/models/Payment');
const Package = require('../src/models/Package');
const PackagePurchase = require('../src/models/PackagePurchase');
const generateToken = require('../src/utils/generateToken');
const paymentService = require('../src/services/paymentService');

describe('Module 4: Payments and Packages Integration Tests', () => {
  const therapistId = '64b1f2e3d4c5a6b7c8d9e0f1';
  const clientId = '64b1f2e3d4c5a6b7c8d9e0f2';
  const sessionId = '64b1f2e3d4c5a6b7c8d9e0f3';
  const packageId = '64b1f2e3d4c5a6b7c8d9e0f4';
  const purchaseId = '64b1f2e3d4c5a6b7c8d9e0f5';

  let therapistToken;

  const mockTherapist = {
    _id: therapistId,
    name: 'Dr. Priya Sharma',
    email: 'priya.sharma@example.com',
    role: 'therapist',
    slug: 'dr-priya-sharma',
    city: 'Mumbai',
    isActive: true,
  };

  const mockClient = {
    _id: clientId,
    therapist: therapistId,
    name: 'Ananya Sen',
    email: 'ananya.sen@example.com',
    phone: '9876543210',
    status: 'active',
  };

  const mockSession = {
    _id: sessionId,
    therapist: mockTherapist,
    clientRecord: mockClient,
    clientDetails: {
      name: 'Ananya Sen',
      email: 'ananya.sen@example.com',
      phone: '9876543210',
    },
    service: {
      name: 'Individual Therapy Consultation',
      duration: 50,
      price: 1500,
    },
    slotStart: new Date('2026-12-01T10:00:00.000Z'),
    slotEnd: new Date('2026-12-01T10:50:00.000Z'),
    status: 'pending',
    paymentStatus: 'pending',
    save: jest.fn().mockResolvedValue(true),
  };

  const mockPackage = {
    _id: packageId,
    therapist: mockTherapist,
    name: '6 Sessions Care Package',
    sessionCount: 6,
    price: 7499,
    validityDays: 180,
    discountPercentage: 15,
    isActive: true,
  };

  beforeAll(() => {
    process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_mock_key';
    process.env.RAZORPAY_KEY_SECRET = 'rzp_test_mock_secret_key_123';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'rzp_test_webhook_secret_xyz';
    therapistToken = generateToken({ id: therapistId, role: 'therapist' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Razorpay Order Creation
  // ───────────────────────────────────────────────────────────────────────────
  describe('POST /api/payments/create-order', () => {
    it('should create a Razorpay order for an advance session booking', async () => {
      jest.spyOn(Session, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockSession),
        }),
      });

      jest.spyOn(paymentService, 'createOrder').mockResolvedValue({
        id: 'order_test_sess_001',
        amount: 150000,
        currency: 'INR',
        receipt: 'rcpt_sess_001',
        status: 'created',
      });

      jest.spyOn(Payment, 'create').mockResolvedValue({
        _id: 'payment_id_001',
        therapist: therapistId,
        client: clientId,
        session: sessionId,
        amount: 1500,
        currency: 'INR',
        status: 'created',
        paymentType: 'session_fee',
        razorpayOrderId: 'order_test_sess_001',
      });

      const res = await request(app)
        .post('/api/payments/create-order')
        .send({ sessionId });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.amount).toBe(1500);
      expect(res.body.data.order.id).toBe('order_test_sess_001');
      expect(res.body.data.paymentId).toBe('payment_id_001');
    });

    it('should create an order for a multi-session package purchase', async () => {
      jest.spyOn(Package, 'findById').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockPackage),
      });

      jest.spyOn(Client, 'findById').mockResolvedValue(mockClient);

      jest.spyOn(paymentService, 'createOrder').mockResolvedValue({
        id: 'order_test_pkg_001',
        amount: 749900,
        currency: 'INR',
        receipt: 'rcpt_pkg_001',
        status: 'created',
      });

      jest.spyOn(Payment, 'create').mockResolvedValue({
        _id: 'payment_id_pkg_001',
        therapist: therapistId,
        client: clientId,
        amount: 7499,
        currency: 'INR',
        status: 'created',
        paymentType: 'package_purchase',
        razorpayOrderId: 'order_test_pkg_001',
      });

      const res = await request(app)
        .post('/api/payments/create-order')
        .send({ packageId, clientId });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.amount).toBe(7499);
      expect(res.body.data.order.id).toBe('order_test_pkg_001');
    });

    it('should reject order creation if neither sessionId nor packageId is provided (422)', async () => {
      const res = await request(app).post('/api/payments/create-order').send({});
      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Payment Verification & HMAC Signature Checking
  // ───────────────────────────────────────────────────────────────────────────
  describe('POST /api/payments/verify', () => {
    it('should verify valid HMAC signature and transition payment to captured & session to confirmed', async () => {
      const orderId = 'order_test_sess_001';
      const paymentId = 'pay_test_001';

      // Generate valid HMAC signature
      const validSignature = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

      const mockPayment = {
        _id: 'payment_id_001',
        therapist: therapistId,
        client: clientId,
        session: sessionId,
        amount: 1500,
        currency: 'INR',
        status: 'created',
        paymentType: 'session_fee',
        razorpayOrderId: orderId,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Payment, 'findOne').mockResolvedValue(mockPayment);
      jest.spyOn(Session, 'findByIdAndUpdate').mockResolvedValue({
        ...mockSession,
        paymentStatus: 'paid',
        status: 'confirmed',
      });

      const res = await request(app)
        .post('/api/payments/verify')
        .send({
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: validSignature,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockPayment.status).toBe('captured');
      expect(mockPayment.invoiceNumber).toMatch(/^INV-/);
      expect(Session.findByIdAndUpdate).toHaveBeenCalledWith(sessionId, {
        $set: { paymentStatus: 'paid', status: 'confirmed' },
      });
    });

    it('should reject invalid signature, mark payment failed and return 400', async () => {
      const orderId = 'order_test_sess_001';
      const paymentId = 'pay_test_001';

      const mockPayment = {
        _id: 'payment_id_001',
        status: 'created',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Payment, 'findOne').mockResolvedValue(mockPayment);

      const res = await request(app)
        .post('/api/payments/verify')
        .send({
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySignature: 'invalid_tampered_signature_999',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(mockPayment.status).toBe('failed');
    });

    it('should be idempotent: re-verifying an already captured payment returns 200 without duplicate action', async () => {
      const mockPayment = {
        _id: 'payment_id_001',
        status: 'captured',
        invoiceNumber: 'INV-2026-001A',
        save: jest.fn(),
      };

      jest.spyOn(Payment, 'findOne').mockResolvedValue(mockPayment);

      const res = await request(app)
        .post('/api/payments/verify')
        .send({
          razorpayOrderId: 'order_test_sess_001',
          razorpayPaymentId: 'pay_test_001',
          razorpaySignature: 'any_signature',
        });

      expect(res.status).toBe(200);
      expect(res.body.message).toContain('already verified');
      expect(mockPayment.save).not.toHaveBeenCalled();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Multi-Session Packages & Redemption
  // ───────────────────────────────────────────────────────────────────────────
  describe('Session Packages & Credits Redemption', () => {
    it('should allow therapist to create a 3, 6, or 12 session package', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      jest.spyOn(Package, 'create').mockResolvedValue({
        _id: 'pkg_12_sessions',
        therapist: therapistId,
        name: '12 Sessions Annual Care',
        sessionCount: 12,
        price: 13999,
        validityDays: 365,
        discountPercentage: 20,
        isActive: true,
      });

      const res = await request(app)
        .post('/api/payments/packages')
        .set('Authorization', `Bearer ${therapistToken}`)
        .send({
          name: '12 Sessions Annual Care',
          sessionCount: 12,
          price: 13999,
          validityDays: 365,
          discountPercentage: 20,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.package.sessionCount).toBe(12);
    });

    it('should redeem a session credit from an active package', async () => {
      const mockPurchase = {
        _id: purchaseId,
        therapist: therapistId,
        client: clientId,
        packageName: '6 Sessions Care Package',
        totalSessions: 6,
        remainingSessions: 5,
        expiresAt: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000), // 90 days in future
        status: 'active',
        redemptions: [],
        save: jest.fn().mockResolvedValue(true),
      };

      const pendingSession = {
        _id: sessionId,
        service: { name: 'Individual Therapy Consultation' },
        slotStart: new Date('2026-12-05T10:00:00.000Z'),
        paymentStatus: 'pending',
        status: 'pending',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Session, 'findById').mockResolvedValue(pendingSession);
      jest.spyOn(PackagePurchase, 'findById').mockResolvedValue(mockPurchase);
      jest.spyOn(Payment, 'create').mockResolvedValue({
        _id: 'pay_red_001',
        paymentType: 'package_redemption',
        amount: 0,
        status: 'captured',
      });

      const res = await request(app)
        .post('/api/payments/redeem-package')
        .send({ sessionId, packagePurchaseId: purchaseId });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockPurchase.remainingSessions).toBe(4);
      expect(pendingSession.paymentStatus).toBe('paid');
      expect(pendingSession.status).toBe('confirmed');
    });

    it('should reject redemption if the package has expired', async () => {
      const expiredPurchase = {
        _id: purchaseId,
        remainingSessions: 3,
        expiresAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
        status: 'active',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Session, 'findById').mockResolvedValue(mockSession);
      jest.spyOn(PackagePurchase, 'findById').mockResolvedValue(expiredPurchase);

      const res = await request(app)
        .post('/api/payments/redeem-package')
        .send({ sessionId, packagePurchaseId: purchaseId });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Package expired');
      expect(expiredPurchase.status).toBe('expired');
    });

    it('should reject redemption if remaining session balance is 0 (exhausted)', async () => {
      const exhaustedPurchase = {
        _id: purchaseId,
        remainingSessions: 0,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        status: 'exhausted',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Session, 'findById').mockResolvedValue(mockSession);
      jest.spyOn(PackagePurchase, 'findById').mockResolvedValue(exhaustedPurchase);

      const res = await request(app)
        .post('/api/payments/redeem-package')
        .send({ sessionId, packagePurchaseId: purchaseId });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('exhausted');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. PDF Invoice Generation & Streaming
  // ───────────────────────────────────────────────────────────────────────────
  describe('GET /api/payments/invoices/:paymentId/download', () => {
    it('should generate and stream a valid PDF invoice with Content-Type application/pdf', async () => {
      const mockPayment = {
        _id: 'payment_id_001',
        therapist: mockTherapist,
        client: mockClient,
        amount: 1500,
        currency: 'INR',
        status: 'captured',
        paymentType: 'session_fee',
        invoiceNumber: 'INV-2026-001ABC',
        invoiceGeneratedAt: new Date(),
        paidAt: new Date(),
        metadata: {
          serviceName: 'Individual Therapy Consultation',
          duration: 50,
          sessionDate: new Date('2026-12-01T10:00:00.000Z'),
        },
      };

      jest.spyOn(Payment, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockPayment),
        }),
      });

      const res = await request(app).get('/api/payments/invoices/payment_id_001/download');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('application/pdf');
      expect(res.headers['content-disposition']).toContain('INV-2026-001ABC.pdf');
      // Validate PDF magic bytes (%PDF)
      expect(res.body.slice(0, 4).toString()).toBe('%PDF');
    });

    it('should reject invoice download if payment is not captured (400)', async () => {
      const pendingPayment = {
        _id: 'payment_id_pending',
        therapist: mockTherapist,
        client: mockClient,
        status: 'created',
      };

      jest.spyOn(Payment, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(pendingPayment),
        }),
      });

      const res = await request(app).get('/api/payments/invoices/payment_id_pending/download');
      expect(res.status).toBe(400);
      expect(res.body.message).toContain('only available for captured payments');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Razorpay Webhook Signature & Idempotent Processing
  // ───────────────────────────────────────────────────────────────────────────
  describe('POST /api/payments/webhook', () => {
    it('should verify webhook HMAC signature and process order.paid idempotently', async () => {
      const orderId = 'order_webhook_001';
      const webhookPayload = {
        event: 'order.paid',
        payload: {
          payment: {
            entity: {
              id: 'pay_wh_001',
              order_id: orderId,
              amount: 150000,
              status: 'captured',
            },
          },
        },
      };

      const rawBody = JSON.stringify(webhookPayload);
      const signature = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

      const mockPayment = {
        _id: 'payment_wh_001',
        razorpayOrderId: orderId,
        status: 'created',
        paymentType: 'session_fee',
        session: sessionId,
        webhookProcessed: false,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Payment, 'findOne').mockResolvedValue(mockPayment);
      jest.spyOn(Session, 'findByIdAndUpdate').mockResolvedValue(mockSession);

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('x-razorpay-signature', signature)
        .set('Content-Type', 'application/json')
        .send(rawBody);

      expect(res.status).toBe(200);
      expect(res.body.received).toBe(true);
      expect(mockPayment.status).toBe('captured');
      expect(mockPayment.webhookProcessed).toBe(true);
    });

    it('should handle duplicate webhook delivery idempotently without re-processing', async () => {
      const orderId = 'order_webhook_001';
      const webhookPayload = {
        event: 'order.paid',
        payload: {
          payment: {
            entity: { id: 'pay_wh_001', order_id: orderId },
          },
        },
      };

      const rawBody = JSON.stringify(webhookPayload);
      const signature = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

      // Already captured and processed
      const mockPayment = {
        _id: 'payment_wh_001',
        razorpayOrderId: orderId,
        status: 'captured',
        webhookProcessed: true,
        save: jest.fn(),
      };

      jest.spyOn(Payment, 'findOne').mockResolvedValue(mockPayment);

      const res = await request(app)
        .post('/api/payments/webhook')
        .set('x-razorpay-signature', signature)
        .set('Content-Type', 'application/json')
        .send(rawBody);

      expect(res.status).toBe(200);
      expect(mockPayment.save).not.toHaveBeenCalled();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 6. Therapist Payment History & Revenue Analytics
  // ───────────────────────────────────────────────────────────────────────────
  describe('GET /api/payments/history', () => {
    it('should return payments list, total revenue and captured count for authenticated therapist', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);

      const paymentsList = [
        { _id: 'p1', amount: 1500, status: 'captured', createdAt: new Date() },
        { _id: 'p2', amount: 7499, status: 'captured', createdAt: new Date() },
        { _id: 'p3', amount: 1500, status: 'failed', createdAt: new Date() },
      ];

      jest.spyOn(Payment, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockResolvedValue(paymentsList),
          }),
        }),
      });

      const res = await request(app)
        .get('/api/payments/history')
        .set('Authorization', `Bearer ${therapistToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.stats.totalRevenue).toBe(8999);
      expect(res.body.data.stats.capturedCount).toBe(2);
      expect(res.body.data.stats.totalCount).toBe(3);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 7. COMPLETION TEST
  // ───────────────────────────────────────────────────────────────────────────
  describe('COMPLETION TEST: Full Payment, Invoicing & Therapist Status Flow', () => {
    it('Client books slot with advance payment, makes payment, receives PDF invoice, and therapist sees captured status', async () => {
      // Step 1: Create booking order
      jest.spyOn(Session, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(mockSession),
        }),
      });

      jest.spyOn(paymentService, 'createOrder').mockResolvedValue({
        id: 'order_completion_001',
        amount: 150000,
        currency: 'INR',
        receipt: 'rcpt_comp_001',
        status: 'created',
      });

      const activePayment = {
        _id: 'payment_completion_001',
        therapist: therapistId,
        client: clientId,
        session: sessionId,
        amount: 1500,
        currency: 'INR',
        status: 'created',
        paymentType: 'session_fee',
        razorpayOrderId: 'order_completion_001',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Payment, 'create').mockResolvedValue(activePayment);

      const orderRes = await request(app)
        .post('/api/payments/create-order')
        .send({ sessionId });

      expect(orderRes.status).toBe(201);
      expect(orderRes.body.data.order.id).toBe('order_completion_001');

      // Step 2: Client checkout success -> Verify HMAC signature
      const validSig = crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update('order_completion_001|pay_comp_001')
        .digest('hex');

      jest.spyOn(Payment, 'findOne').mockResolvedValue(activePayment);
      jest.spyOn(Session, 'findByIdAndUpdate').mockResolvedValue({
        ...mockSession,
        paymentStatus: 'paid',
        status: 'confirmed',
      });

      const verifyRes = await request(app)
        .post('/api/payments/verify')
        .send({
          razorpayOrderId: 'order_completion_001',
          razorpayPaymentId: 'pay_comp_001',
          razorpaySignature: validSig,
        });

      expect(verifyRes.status).toBe(200);
      expect(activePayment.status).toBe('captured');
      expect(activePayment.invoiceNumber).toBeDefined();

      // Step 3: Client downloads generated PDF tax invoice
      const invoicePayment = {
        ...activePayment,
        therapist: mockTherapist,
        client: mockClient,
        metadata: {
          serviceName: 'Individual Therapy Consultation',
          sessionDate: new Date('2026-12-01T10:00:00.000Z'),
        },
      };

      jest.spyOn(Payment, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(invoicePayment),
        }),
      });

      const invoiceRes = await request(app).get(
        `/api/payments/invoices/${activePayment._id}/download`
      );

      expect(invoiceRes.status).toBe(200);
      expect(invoiceRes.headers['content-type']).toBe('application/pdf');
      expect(invoiceRes.body.slice(0, 4).toString()).toBe('%PDF');

      // Step 4: Therapist views payment history and confirms updated revenue & session status
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      jest.spyOn(Payment, 'find').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            sort: jest.fn().mockResolvedValue([activePayment]),
          }),
        }),
      });

      const historyRes = await request(app)
        .get('/api/payments/history')
        .set('Authorization', `Bearer ${therapistToken}`);

      expect(historyRes.status).toBe(200);
      expect(historyRes.body.data.stats.totalRevenue).toBe(1500);
      expect(historyRes.body.data.stats.capturedCount).toBe(1);
      expect(historyRes.body.data.payments[0].status).toBe('captured');
    });
  });
});
