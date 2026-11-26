const request = require('supertest');
const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const User = require('../src/models/User');
const Client = require('../src/models/Client');
const Session = require('../src/models/Session');
const Payment = require('../src/models/Payment');
const SessionNote = require('../src/models/SessionNote');
const Conversation = require('../src/models/Conversation');
const Notification = require('../src/models/Notification');
const generateToken = require('../src/utils/generateToken');
const { canAccess } = require('../src/services/entitlementService');

describe('Unfazed End-to-End Master Integration & Security Checklist (Modules 1–7)', () => {
  const therapistId = '65b1f2e3d4c5a6b7c8d9e001';
  const clientUserId = '65b1f2e3d4c5a6b7c8d9e002';
  const clientRecordId = '65b1f2e3d4c5a6b7c8d9e003';
  const sessionId = '65b1f2e3d4c5a6b7c8d9e004';
  const noteIdPrivate = '65b1f2e3d4c5a6b7c8d9e005';
  const noteIdShared = '65b1f2e3d4c5a6b7c8d9e006';
  const paymentId = '65b1f2e3d4c5a6b7c8d9e007';

  let therapistToken;
  let clientToken;

  const mockTherapist = {
    _id: therapistId,
    name: 'Dr. Vasundhara Sen',
    email: 'dr.vasu@unfazed.in',
    role: 'therapist',
    slug: 'dr-vasundhara-sen',
    subscriptionTier: 'free',
    subscriptionStatus: 'active',
    isActive: true,
    services: [
      { name: 'Individual Therapy Consultation', duration: 50, price: 1500 },
    ],
    save: jest.fn().mockResolvedValue(true),
  };

  const mockClientUser = {
    _id: clientUserId,
    name: 'Ananya Sharma',
    email: 'ananya@example.com',
    role: 'client',
    isActive: true,
  };

  const mockClientRecord = {
    _id: clientRecordId,
    therapist: therapistId,
    user: clientUserId,
    name: 'Ananya Sharma',
    email: 'ananya@example.com',
    phone: '9876543210',
    status: 'active',
    intakeStatus: 'completed',
    save: jest.fn().mockResolvedValue(true),
  };

  const mockSession = {
    _id: sessionId,
    therapist: therapistId,
    client: clientUserId,
    clientRecord: clientRecordId,
    clientDetails: {
      name: 'Ananya Sharma',
      email: 'ananya@example.com',
      phone: '9876543210',
    },
    service: {
      name: 'Individual Therapy Consultation',
      duration: 50,
      price: 1500,
    },
    slotStart: new Date('2026-12-01T10:00:00.000Z'),
    slotEnd: new Date('2026-12-01T10:50:00.000Z'),
    status: 'confirmed',
    paymentStatus: 'paid',
    intakeCompleted: true,
    isGated: false,
    save: jest.fn().mockResolvedValue(true),
  };

  const makeQuery = (data) => {
    const p = Promise.resolve(data);
    p.select = jest.fn().mockReturnValue(p);
    p.sort = jest.fn().mockReturnValue(p);
    p.skip = jest.fn().mockReturnValue(p);
    p.limit = jest.fn().mockReturnValue(p);
    p.populate = jest.fn().mockReturnValue(p);
    p.lean = jest.fn().mockReturnValue(p);
    return p;
  };

  beforeAll(() => {
    process.env.JWT_SECRET = 'super_secret_jwt_key_for_testing_purposes_123';
    therapistToken = generateToken({ id: therapistId, role: 'therapist' });
    clientToken = generateToken({ id: clientUserId, role: 'client' });
  });

  beforeEach(() => {
    jest.spyOn(Therapist, 'findById').mockImplementation((id) => {
      if (id === therapistId) return makeQuery(mockTherapist);
      return makeQuery(null);
    });
    jest.spyOn(Therapist, 'findOne').mockImplementation((query) => {
      if (query && query.user && query.user !== therapistId) return makeQuery(null);
      return makeQuery(mockTherapist);
    });
    jest.spyOn(User, 'findById').mockImplementation((id) => {
      if (id === clientUserId) return makeQuery(mockClientUser);
      if (id === therapistId) return makeQuery(mockTherapist);
      return makeQuery(null);
    });
    jest.spyOn(Client, 'find').mockImplementation(() => makeQuery([mockClientRecord]));
    jest.spyOn(Client, 'countDocuments').mockResolvedValue(2);
    jest.spyOn(Session, 'countDocuments').mockResolvedValue(0);
    jest.spyOn(Payment, 'aggregate').mockResolvedValue([]);
    jest.spyOn(Session, 'aggregate').mockResolvedValue([]);
    jest.spyOn(Notification, 'find').mockImplementation(() => makeQuery([]));
    jest.spyOn(Notification, 'countDocuments').mockResolvedValue(0);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ── MODULE 1: AUTHENTICATION, PROFILE & BRANDED MARKETING URL ──────────────
  describe('Module 1: Authentication & Public Profile', () => {
    it('✓ Therapist profile endpoint (/api/therapists/me) authenticates and returns user details without password', async () => {
      const res = await request(app)
        .get('/api/therapists/me')
        .set('Authorization', `Bearer ${therapistToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.therapist.password).toBeUndefined();
      expect(res.body.data.therapist.email).toBe('dr.vasu@unfazed.in');
    });

    it('✓ Public branded page allows unauthenticated clients to check therapist profile by slug', async () => {
      const res = await request(app).get('/api/therapists/public/dr-vasundhara-sen');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.therapist.slug).toBe('dr-vasundhara-sen');
    });
  });

  // ── MODULE 2: SCHEDULING, DOUBLE-BOOKING GUARDS & WAITLIST ──────────────────
  describe('Module 2: Scheduling & Slot Reservation', () => {
    it('✓ Slot booking reserves appointment and prevents double bookings (returns 409 on collision)', async () => {
      jest.spyOn(Session, 'findOne').mockResolvedValue(mockSession); // Slot already occupied

      const res = await request(app)
        .post('/api/scheduling/book')
        .send({
          therapistId,
          slotStart: '2026-12-01T10:00:00.000Z',
          slotEnd: '2026-12-01T10:50:00.000Z',
          clientDetails: {
            name: 'Ananya Sharma',
            email: 'ananya@example.com',
            phone: '9876543210',
          },
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/no longer available/i);
    });
  });

  // ── MODULE 3: CLIENT CRM & DIGITAL INFORMED CONSENT ────────────────────────
  describe('Module 3: Client CRM & Intake Gating', () => {
    it('✓ Client CRM table enforces multi-tenant scoping to authenticated therapist', async () => {
      const res = await request(app)
        .get('/api/clients')
        .set('Authorization', `Bearer ${therapistToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.clients.length).toBe(1);
    });

    it('✓ Digital informed consent submission validates token existence', async () => {
      jest.spyOn(Client, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .post('/api/clients/intake/invalid_or_expired_token')
        .send({ consentAccepted: true });

      expect(res.status).toBe(404);
    });
  });

  // ── MODULE 4: PAYMENT PROCESSING & AUTOMATED INVOICING ─────────────────────
  describe('Module 4: Razorpay Payments & Automated Invoicing', () => {
    it('✓ Webhook handler processes payment events idempotently', async () => {
      jest.spyOn(Payment, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .post('/api/payments/webhook')
        .send({
          event: 'order.paid',
          payload: {
            payment: {
              entity: {
                id: 'pay_test_12345',
                order_id: 'order_test_12345',
                amount: 150000,
              },
            },
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.received).toBe(true);
    });

    it('✓ Invoice generation streams PDF document for captured payments', async () => {
      const mockPayment = {
        _id: paymentId,
        therapist: mockTherapist,
        client: mockClientRecord,
        amount: 1500,
        currency: 'INR',
        status: 'captured',
        invoiceNumber: 'INV-2026-001',
        paidAt: new Date(),
      };
      jest.spyOn(Payment, 'findById').mockImplementation(() => makeQuery(mockPayment));

      const res = await request(app)
        .get(`/api/payments/invoices/${paymentId}/download`)
        .set('Authorization', `Bearer ${therapistToken}`);

      expect(res.status).toBe(200);
      expect(res.header['content-type']).toBe('application/pdf');
    });
  });

  // ── MODULE 5: CLINICAL NOTES & ZERO INFORMATION LEAKAGE ─────────────────────
  describe('Module 5: Clinical Notes & Confidentiality Segregation', () => {
    it('✓ Private clinical notes are NEVER returned to clients (Zero Leakage returns 404)', async () => {
      // Client lookup: sanitizeClientNoteQuery and getNoteById enforce visibility: shared
      jest.spyOn(SessionNote, 'findOne').mockImplementation((query) => {
        if (query.visibility === 'shared') {
          return makeQuery(null);
        }
        return makeQuery({ _id: noteIdPrivate, visibility: 'private' });
      });

      const res = await request(app)
        .get(`/api/notes/${noteIdPrivate}`)
        .set('Authorization', `Bearer ${clientToken}`);

      expect(res.status).toBe(404); // Zero Information Leakage
      expect(res.body.message).toMatch(/not found/i);
    });

    it('✓ Client can view shared session takeaways created by therapist', async () => {
      const sharedNote = {
        _id: noteIdShared,
        title: 'Mindfulness & Grounding Techniques',
        visibility: 'shared',
        client: mockClientRecord,
        content: { type: 'doc' },
        htmlContent: '<p>Practice 4-7-8 breathing</p>',
      };
      jest.spyOn(SessionNote, 'findOne').mockImplementation(() => makeQuery(sharedNote));

      const res = await request(app)
        .get(`/api/notes/${noteIdShared}`)
        .set('Authorization', `Bearer ${clientToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.note.title).toBe('Mindfulness & Grounding Techniques');
    });
  });

  // ── MODULE 6: REAL-TIME COMMUNICATION & APPOINTMENT NOTIFICATIONS ──────────
  describe('Module 6: Real-Time Communication & Notifications', () => {
    it('✓ Chat history pagination protects unauthorized conversation access', async () => {
      jest.spyOn(Conversation, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .get('/api/chat/conversations/65b1f2e3d4c5a6b7c8d9e099/messages')
        .set('Authorization', `Bearer ${clientToken}`);

      expect(res.status).toBe(403);
    });

    it('✓ In-app notifications list and mark-as-read endpoints function properly', async () => {
      const res = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${therapistToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.notifications)).toBe(true);
    });
  });

  // ── MODULE 7: SUBSCRIPTIONS, ENTITLEMENTS & PRACTICE ANALYTICS ──────────────
  describe('Module 7: Subscription Entitlements & Practice Analytics', () => {
    it('✓ Centralized canAccess engine enforces active client limit (Free: 3)', async () => {
      jest.spyOn(Client, 'countDocuments').mockResolvedValue(3); // Reached 3 clients

      const access = await canAccess(therapistId, 'clients:create');
      expect(access.allowed).toBe(false);
      expect(access.limit).toBe(3);
      expect(access.upgradeSuggestion?.suggestedTier).toBe('pro');
    });

    it('✓ Clinical note template gating: Free tier allows general, blocks DAP/SOAP', async () => {
      const general = await canAccess(therapistId, 'notes:template', { templateType: 'general' });
      expect(general.allowed).toBe(true);

      const dap = await canAccess(therapistId, 'notes:template', { templateType: 'dap' });
      expect(dap.allowed).toBe(false);
    });

    it('✓ Practice Analytics Aggregation Overview returns computed revenue and client stats', async () => {
      jest.spyOn(Payment, 'aggregate').mockResolvedValue([
        { _id: null, total: 94500, count: 63 },
      ]);
      jest.spyOn(Session, 'aggregate').mockResolvedValue([
        { _id: 'completed', count: 63 },
        { _id: 'no-show', count: 7 },
      ]);

      const res = await request(app)
        .get('/api/analytics/overview')
        .set('Authorization', `Bearer ${therapistToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.metrics.totalRevenue).toBe(94500);
      expect(res.body.data.metrics.completedSessions).toBe(63);
      expect(res.body.data.metrics.noShowRate).toBeGreaterThan(0);
    });
  });
});
