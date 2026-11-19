const request = require('supertest');
const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const Client = require('../src/models/Client');
const Session = require('../src/models/Session');
const generateToken = require('../src/utils/generateToken');

describe('Module 3: Client CRM & Intake Tests', () => {
  const therapistAId = '64b1f2e3d4c5a6b7c8d9e0f1';
  const therapistBId = '64b1f2e3d4c5a6b7c8d9e0f2';

  const mockTherapistA = {
    _id: therapistAId,
    name: 'Dr. Priya Sharma',
    email: 'priya.sharma@example.com',
    role: 'therapist',
    slug: 'dr-priya-sharma',
    isActive: true,
  };

  const mockTherapistB = {
    _id: therapistBId,
    name: 'Dr. Amit Patel',
    email: 'amit.patel@example.com',
    role: 'therapist',
    slug: 'dr-amit-patel',
    isActive: true,
  };

  let tokenTherapistA;
  let tokenTherapistB;

  const mockClientA = {
    _id: 'client_id_001',
    therapist: therapistAId,
    name: 'Ananya Sen',
    email: 'ananya.sen@example.com',
    phone: '9876543210',
    status: 'active',
    intakeStatus: 'pending',
    intakeToken: 'test_token_abc_123',
    intakeTokenExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    totalSessions: 1,
    lastSessionDate: new Date('2026-11-20T10:00:00.000Z'),
    intakeForm: {
      personal: { city: 'Mumbai', gender: 'female' },
      emergencyContact: {},
      presentingConcerns: {},
      medicalHistory: {},
    },
    consent: {
      accepted: false,
      acceptedAt: null,
    },
    save: jest.fn().mockResolvedValue(true),
  };

  beforeAll(() => {
    process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
    tokenTherapistA = generateToken({ id: therapistAId, role: 'therapist' });
    tokenTherapistB = generateToken({ id: therapistBId, role: 'therapist' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Therapist Isolation & Ownership Guards
  // ───────────────────────────────────────────────────────────────────────────
  describe('Tenant Isolation & Ownership Enforcement', () => {
    it('should reject unauthenticated access to client endpoints (401)', async () => {
      const res = await request(app).get('/api/clients');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should prevent Therapist B from viewing Therapist A\'s client profile (404/Isolated)', async () => {
      jest.spyOn(Therapist, 'findById').mockImplementation(async (id) => {
        if (id === therapistBId) return mockTherapistB;
        return null;
      });

      // Query scopes to { _id: id, therapist: therapistBId }, so mockClientA returns null
      jest.spyOn(Client, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .get('/api/clients/client_id_001')
        .set('Authorization', `Bearer ${tokenTherapistB}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not found/i);
    });

    it('should prevent Therapist B from updating Therapist A\'s client', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapistB);
      jest.spyOn(Client, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .put('/api/clients/client_id_001')
        .set('Authorization', `Bearer ${tokenTherapistB}`)
        .send({ notes: 'Malicious note injection' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Client Listing, Search, Filter, Pagination
  // ───────────────────────────────────────────────────────────────────────────
  describe('GET /api/clients (List, Search, Filter & Pagination)', () => {
    it('should list clients belonging strictly to authenticated therapist', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapistA);

      const mockFindQuery = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        select: jest.fn().mockResolvedValue([mockClientA]),
      };
      jest.spyOn(Client, 'find').mockReturnValue(mockFindQuery);
      jest.spyOn(Client, 'countDocuments').mockResolvedValue(1);

      const res = await request(app)
        .get('/api/clients?status=active&page=1&limit=10')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.clients.length).toBe(1);
      expect(res.body.data.clients[0].name).toBe('Ananya Sen');
      expect(res.body.meta.total).toBe(1);
      expect(res.body.meta.page).toBe(1);
    });

    it('should filter clients by search keyword', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapistA);

      const mockFindQuery = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        select: jest.fn().mockResolvedValue([mockClientA]),
      };
      const findSpy = jest.spyOn(Client, 'find').mockReturnValue(mockFindQuery);
      jest.spyOn(Client, 'countDocuments').mockResolvedValue(1);

      const res = await request(app)
        .get('/api/clients?search=Ananya')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(res.status).toBe(200);
      expect(findSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          therapist: therapistAId,
          $or: expect.arrayContaining([
            expect.objectContaining({ name: expect.any(RegExp) }),
          ]),
        })
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Client Profile & Session History View
  // ───────────────────────────────────────────────────────────────────────────
  describe('GET /api/clients/:id', () => {
    it('should retrieve full client profile and session history for therapist', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapistA);
      jest.spyOn(Client, 'findOne').mockResolvedValue(mockClientA);

      const mockSessions = [
        {
          _id: 'session_001',
          therapist: therapistAId,
          slotStart: new Date('2026-11-20T10:00:00.000Z'),
          status: 'confirmed',
          service: { name: 'Individual Consultation', price: 1500 },
          paymentStatus: 'pending',
          isGated: false,
        },
      ];
      jest.spyOn(Session, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue(mockSessions),
      });

      const res = await request(app)
        .get('/api/clients/client_id_001')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.client.name).toBe('Ananya Sen');
      expect(res.body.data.sessions.length).toBe(1);
      expect(res.body.data.payments).toBeDefined();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Tokenized Client Intake & Digital Consent Flow
  // ───────────────────────────────────────────────────────────────────────────
  describe('Public / Tokenized Client Intake & Informed Consent', () => {
    it('GET /api/clients/intake/:token should load intake metadata and consent text', async () => {
      const mockPopulatedClient = {
        ...mockClientA,
        therapist: mockTherapistA,
      };

      jest.spyOn(Client, 'findOne').mockReturnValue({
        populate: jest.fn().mockResolvedValue(mockPopulatedClient),
      });

      const res = await request(app).get('/api/clients/intake/test_token_abc_123');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.client.name).toBe('Ananya Sen');
      expect(res.body.data.therapist.name).toBe('Dr. Priya Sharma');
      expect(res.body.data.consentText).toBeDefined();
      expect(res.body.data.consentVersion).toBe('v1.0');
    });

    it('POST /api/clients/intake/:token should reject submission if consentAccepted is false (422)', async () => {
      const res = await request(app)
        .post('/api/clients/intake/test_token_abc_123')
        .send({
          intakeForm: { personal: { city: 'Mumbai' } },
          consentAccepted: false,
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/consent/i);
    });

    it('POST /api/clients/intake/:token should record intake, capture digital consent timestamp, IP, and un-gate sessions', async () => {
      const clientToUpdate = {
        ...mockClientA,
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(Client, 'findOne').mockResolvedValue(clientToUpdate);
      const updateManySpy = jest.spyOn(Session, 'updateMany').mockResolvedValue({ modifiedCount: 1 });

      const intakePayload = {
        intakeForm: {
          personal: {
            dob: '1995-05-15',
            gender: 'female',
            city: 'Mumbai',
            state: 'Maharashtra',
            occupation: 'Designer',
          },
          emergencyContact: {
            name: 'Sunita Sen',
            relation: 'Mother',
            phone: '9876543219',
          },
          presentingConcerns: {
            primaryReasons: ['Anxiety & Worry', 'Workplace Stress & Burnout'],
            description: 'Experiencing elevated anxiety over the past 3 months.',
            goals: 'Develop cognitive tools and manage work pressure.',
            severity: 'moderate',
          },
          medicalHistory: {
            currentMedications: 'None',
            medicalConditions: 'None',
            previousTherapy: false,
          },
          preferences: {
            preferredFormat: 'video',
            preferredLanguage: 'English',
          },
        },
        consentAccepted: true,
      };

      const res = await request(app)
        .post('/api/clients/intake/test_token_abc_123')
        .set('User-Agent', 'Mozilla/5.0 Jest-Test-Agent')
        .set('X-Forwarded-For', '203.0.113.195')
        .send(intakePayload);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.client.intakeStatus).toBe('completed');
      expect(clientToUpdate.intakeStatus).toBe('completed');
      expect(clientToUpdate.intakeToken).toBeNull(); // Token consumed
      expect(clientToUpdate.consent.accepted).toBe(true);
      expect(clientToUpdate.consent.ipAddress).toBe('203.0.113.195');
      expect(clientToUpdate.consent.userAgent).toBe('Mozilla/5.0 Jest-Test-Agent');
      expect(clientToUpdate.consent.acceptedAt).toBeDefined();

      // Verified Session un-gating
      expect(updateManySpy).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          $set: { intakeCompleted: true, isGated: false },
        })
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Resend Intake Link
  // ───────────────────────────────────────────────────────────────────────────
  describe('POST /api/clients/:id/resend-intake', () => {
    it('should generate a fresh intake token for the client', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapistA);
      const clientObj = {
        ...mockClientA,
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(Client, 'findOne').mockResolvedValue(clientObj);

      const res = await request(app)
        .post('/api/clients/client_id_001/resend-intake')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.intakeToken).toBeDefined();
      expect(res.body.data.intakeUrl).toMatch(/^\/intake\//);
      expect(clientObj.save).toHaveBeenCalled();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 6. CRITICAL COMPLETION TEST
  // ───────────────────────────────────────────────────────────────────────────
  describe('CRITICAL COMPLETION TEST: Full End-to-End Client Intake & Session Cleared Workflow', () => {
    it('Step 1: New client completes intake & digital consent before first session -> Session is un-gated and therapist sees intake, timestamp, and session history', async () => {
      // 1. Client completes intake
      const activeClient = {
        _id: 'client_completion_001',
        therapist: therapistAId,
        name: 'Rohan Mehra',
        email: 'rohan.mehra@example.com',
        phone: '9812345678',
        status: 'active',
        intakeStatus: 'pending',
        intakeToken: 'rohan_secure_intake_token',
        intakeTokenExpiresAt: new Date(Date.now() + 86400000),
        totalSessions: 1,
        lastSessionDate: new Date('2026-11-25T11:00:00.000Z'),
        intakeForm: {},
        consent: {},
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Client, 'findOne').mockResolvedValue(activeClient);
      jest.spyOn(Session, 'updateMany').mockResolvedValue({ modifiedCount: 1 });

      const intakeRes = await request(app)
        .post('/api/clients/intake/rohan_secure_intake_token')
        .set('User-Agent', 'Chrome/120.0 Mobile')
        .set('X-Forwarded-For', '49.36.12.88')
        .send({
          intakeForm: {
            personal: { dob: '1992-08-20', city: 'Delhi', gender: 'male' },
            emergencyContact: { name: 'Kavita Mehra', relation: 'Sister', phone: '9812349999' },
            presentingConcerns: {
              primaryReasons: ['Workplace Stress & Burnout'],
              description: 'Exhaustion and work anxiety.',
              goals: 'Work-life balance strategies',
              severity: 'moderate',
            },
          },
          consentAccepted: true,
        });

      expect(intakeRes.status).toBe(200);
      expect(intakeRes.body.data.client.intakeStatus).toBe('completed');
      expect(activeClient.consent.ipAddress).toBe('49.36.12.88');
      expect(activeClient.consent.accepted).toBe(true);

      // 2. Therapist searches for and views client profile
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapistA);

      // Therapist finds client in list
      const findQuery = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        select: jest.fn().mockResolvedValue([activeClient]),
      };
      jest.spyOn(Client, 'find').mockReturnValue(findQuery);
      jest.spyOn(Client, 'countDocuments').mockResolvedValue(1);

      const listRes = await request(app)
        .get('/api/clients?search=Rohan')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(listRes.status).toBe(200);
      expect(listRes.body.data.clients[0].name).toBe('Rohan Mehra');
      expect(listRes.body.data.clients[0].intakeStatus).toBe('completed');

      // 3. Therapist opens individual Client Profile
      jest.spyOn(Client, 'findOne').mockResolvedValue(activeClient);
      const rohanSessions = [
        {
          _id: 'session_rohan_001',
          therapist: therapistAId,
          clientRecord: activeClient._id,
          slotStart: new Date('2026-11-25T11:00:00.000Z'),
          status: 'confirmed',
          service: { name: 'Individual Therapy Consultation', price: 1500 },
          intakeCompleted: true,
          isGated: false,
        },
      ];
      jest.spyOn(Session, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue(rohanSessions),
      });

      const profileRes = await request(app)
        .get('/api/clients/client_completion_001')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(profileRes.status).toBe(200);
      expect(profileRes.body.data.client.name).toBe('Rohan Mehra');
      expect(profileRes.body.data.client.consent.accepted).toBe(true);
      expect(profileRes.body.data.client.consent.ipAddress).toBe('49.36.12.88');
      expect(profileRes.body.data.client.intakeForm.emergencyContact.name).toBe('Kavita Mehra');
      expect(profileRes.body.data.sessions.length).toBe(1);
      expect(profileRes.body.data.sessions[0].isGated).toBe(false);
    });
  });
});
