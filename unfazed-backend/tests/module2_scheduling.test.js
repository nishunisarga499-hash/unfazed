const request = require('supertest');
const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const User = require('../src/models/User');
const Client = require('../src/models/Client');
const Availability = require('../src/models/Availability');
const Session = require('../src/models/Session');
const Waitlist = require('../src/models/Waitlist');
const {
  generateAvailableSlots,
  isDateBlocked,
  hasSessionOverlap,
} = require('../src/services/slotService');
const generateToken = require('../src/utils/generateToken');

describe('Module 2: Scheduling System Tests', () => {
  const mockTherapistId = '64b1f2e3d4c5a6b7c8d9e0f1';
  const mockTherapist = {
    _id: mockTherapistId,
    name: 'Dr. Priya Sharma',
    email: 'priya.sharma@example.com',
    role: 'therapist',
    slug: 'dr-priya-sharma',
    phone: '9876543210',
    city: 'Mumbai',
    isActive: true,
    services: [
      { name: 'Initial Consultation', duration: 50, price: 1500 },
      { name: 'Brief Check-in', duration: 30, price: 900 },
      { name: 'Extended Psychotherapy', duration: 90, price: 2500 },
    ],
  };

  const mockWeeklySchedule = [
    {
      dayOfWeek: 1, // Monday
      isActive: true,
      timeRanges: [{ start: '09:00', end: '12:00' }, { start: '14:00', end: '17:00' }],
    },
    {
      dayOfWeek: 2, // Tuesday
      isActive: true,
      timeRanges: [{ start: '10:00', end: '16:00' }],
    },
    {
      dayOfWeek: 3, // Wednesday
      isActive: false,
      timeRanges: [],
    },
  ];

  let therapistToken;

  beforeAll(() => {
    process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
    therapistToken = generateToken({ id: mockTherapistId, role: 'therapist' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Slot Generation & Helper Unit Tests
  // ───────────────────────────────────────────────────────────────────────────
  describe('Slot Service Utilities & Slot Generation', () => {
    it('isDateBlocked() correctly flags blocked dates', () => {
      const blockedDates = [
        {
          startDate: new Date('2026-07-10T00:00:00.000Z'),
          endDate: new Date('2026-07-15T23:59:59.000Z'),
        },
      ];
      expect(isDateBlocked(new Date('2026-07-12'), blockedDates, 'Asia/Kolkata')).toBe(true);
      expect(isDateBlocked(new Date('2026-07-20'), blockedDates, 'Asia/Kolkata')).toBe(false);
    });

    it('hasSessionOverlap() correctly checks standard interval intersection: startA < endB && endA > startB', () => {
      const sessions = [
        {
          slotStart: new Date('2026-06-01T10:00:00.000Z'),
          slotEnd: new Date('2026-06-01T10:50:00.000Z'),
        },
      ];

      // Exact match -> overlap
      expect(
        hasSessionOverlap(
          new Date('2026-06-01T10:00:00.000Z'),
          new Date('2026-06-01T10:50:00.000Z'),
          sessions
        )
      ).toBe(true);

      // Partial overlap (starts during session)
      expect(
        hasSessionOverlap(
          new Date('2026-06-01T10:30:00.000Z'),
          new Date('2026-06-01T11:20:00.000Z'),
          sessions
        )
      ).toBe(true);

      // Adjacent (starts right when previous ends) -> no overlap
      expect(
        hasSessionOverlap(
          new Date('2026-06-01T10:50:00.000Z'),
          new Date('2026-06-01T11:40:00.000Z'),
          sessions
        )
      ).toBe(false);

      // Completely outside -> no overlap
      expect(
        hasSessionOverlap(
          new Date('2026-06-01T14:00:00.000Z'),
          new Date('2026-06-01T14:50:00.000Z'),
          sessions
        )
      ).toBe(false);
    });

    it('generateAvailableSlots() generates discrete slots across dates', async () => {
      jest.spyOn(Availability, 'findOne').mockResolvedValue({
        timezone: 'Asia/Kolkata',
        bufferTimeMinutes: 10,
        weeklySchedule: mockWeeklySchedule,
        blockedDates: [],
      });
      jest.spyOn(Session, 'find').mockReturnValue([]);
      jest.spyOn(Waitlist, 'find').mockReturnValue([]);

      // June 7, 2027 is a Monday (future date)
      const result = await generateAvailableSlots({
        therapistId: mockTherapistId,
        startDate: '2027-06-07',
        endDate: '2027-06-07',
        durationMinutes: 50,
      });

      expect(result.timezone).toBe('Asia/Kolkata');
      expect(result.durationMinutes).toBe(50);
      expect(result.slotsByDate['2027-06-07']).toBeDefined();
      expect(result.slotsByDate['2027-06-07'].length).toBeGreaterThan(0);

      const firstSlot = result.slotsByDate['2027-06-07'][0];
      expect(firstSlot.slotStart).toBeDefined();
      expect(firstSlot.slotEnd).toBeDefined();
      expect(firstSlot.displayTime).toBeDefined();
      expect(firstSlot.isAvailable).toBe(true);
    });

    it('should support multiple session durations: 30, 45, 60, and 90 minutes', async () => {
      const schedule = [
        {
          dayOfWeek: 1, // Monday
          isActive: true,
          timeRanges: [{ start: '09:00', end: '12:00' }], // 180 minutes
        },
      ];

      for (const dur of [30, 45, 60, 90]) {
        jest.spyOn(Availability, 'findOne').mockResolvedValue({
          timezone: 'Asia/Kolkata',
          bufferTimeMinutes: 0,
          weeklySchedule: schedule,
          blockedDates: [],
        });
        jest.spyOn(Session, 'find').mockReturnValue([]);
        jest.spyOn(Waitlist, 'find').mockReturnValue([]);

        const res = await generateAvailableSlots({
          therapistId: mockTherapistId,
          startDate: '2027-06-07',
          endDate: '2027-06-07',
          durationMinutes: dur,
        });

        const count = res.slotsByDate['2027-06-07'].length;
        expect(count).toBe(Math.floor(180 / dur));
      }
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Public Scheduling Endpoints
  // ───────────────────────────────────────────────────────────────────────────
  describe('GET /api/scheduling/public/:slug/slots', () => {
    it('should return 404 for unknown therapist slug', async () => {
      jest.spyOn(Therapist, 'findOne').mockResolvedValue(null);

      const res = await request(app).get('/api/scheduling/public/non-existent-slug/slots');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('should return available slots for valid therapist slug', async () => {
      jest.spyOn(Therapist, 'findOne').mockResolvedValue(mockTherapist);
      jest.spyOn(Availability, 'findOne').mockResolvedValue({
        timezone: 'Asia/Kolkata',
        bufferTimeMinutes: 10,
        weeklySchedule: mockWeeklySchedule,
        blockedDates: [],
      });
      jest.spyOn(Session, 'find').mockReturnValue([]);
      jest.spyOn(Waitlist, 'find').mockReturnValue([]);

      const res = await request(app).get(
        '/api/scheduling/public/dr-priya-sharma/slots?startDate=2026-06-01&endDate=2026-06-01&duration=50'
      );

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.therapist.slug).toBe('dr-priya-sharma');
      expect(res.body.data.days).toBeDefined();
      expect(Array.isArray(res.body.data.days)).toBe(true);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Booking Validation & Double Booking Prevention (Completion Test)
  // ───────────────────────────────────────────────────────────────────────────
  describe('POST /api/scheduling/book', () => {
    beforeEach(() => {
      jest.spyOn(Client, 'findOne').mockResolvedValue(null);
      jest.spyOn(Client, 'create').mockImplementation(async (data) => ({
        _id: 'mock_client_record_001',
        intakeStatus: 'pending',
        intakeToken: 'test_token',
        ...data,
        save: jest.fn().mockResolvedValue(true),
      }));
    });

    it('should validate required fields for booking', async () => {
      const res = await request(app).post('/api/scheduling/book').send({});
      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });

    it('should successfully book an open slot', async () => {
      const targetStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const targetEnd = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();

      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      jest.spyOn(Session, 'findOne').mockResolvedValue(null);
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      jest.spyOn(User, 'create').mockResolvedValue({
        _id: 'client_id_001',
        name: 'Ananya Sen',
        email: 'ananya@example.com',
        role: 'client',
      });

      const mockCreatedSession = {
        _id: 'session_id_001',
        therapist: mockTherapistId,
        client: 'client_id_001',
        clientDetails: {
          name: 'Ananya Sen',
          email: 'ananya@example.com',
          phone: '9876543210',
        },
        service: { name: 'Initial Consultation', duration: 50, price: 1500 },
        slotStart: new Date(targetStart),
        slotEnd: new Date(targetEnd),
        status: 'confirmed',
        paymentStatus: 'pending',
      };
      jest.spyOn(Session, 'create').mockResolvedValue(mockCreatedSession);

      const res = await request(app)
        .post('/api/scheduling/book')
        .send({
          therapistId: mockTherapistId,
          slotStart: targetStart,
          slotEnd: targetEnd,
          service: { name: 'Initial Consultation', duration: 50, price: 1500 },
          clientDetails: {
            name: 'Ananya Sen',
            email: 'ananya@example.com',
            phone: '9876543210',
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.session.status).toBe('confirmed');
      expect(res.body.data.session.clientDetails.name).toBe('Ananya Sen');
    });

    it('should reject booking when slot overlaps with an existing confirmed session (409 Conflict)', async () => {
      const targetStart = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const targetEnd = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();

      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      jest.spyOn(Session, 'findOne').mockResolvedValue({
        _id: 'session_existing_001',
        therapist: mockTherapistId,
        slotStart: new Date(targetStart),
        slotEnd: new Date(targetEnd),
        status: 'confirmed',
      });

      const res = await request(app)
        .post('/api/scheduling/book')
        .send({
          therapistId: mockTherapistId,
          slotStart: targetStart,
          slotEnd: targetEnd,
          service: { name: 'Initial Consultation', duration: 50, price: 1500 },
          clientDetails: {
            name: 'Second Client',
            email: 'client2@example.com',
            phone: '9876543211',
          },
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already booked/i);
    });

    // ─────────────────────────────────────────────────────────────────────────
    // CRITICAL COMPLETION TEST: Simultaneous Race Condition Double Booking
    // ─────────────────────────────────────────────────────────────────────────
    it('CRITICAL COMPLETION TEST: guarantees under two simultaneous booking requests, exactly one succeeds (201) and one fails (409)', async () => {
      const targetStart = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const targetEnd = new Date(Date.now() + 49 * 60 * 60 * 1000).toISOString();

      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      jest.spyOn(User, 'create').mockImplementation(async (data) => ({
        _id: `client_${Date.now()}_${Math.random()}`,
        ...data,
      }));

      // Emulate concurrent database insert race:
      // The first call succeeds. The concurrent call detects unique index violation (code 11000)
      let booked = false;
      jest.spyOn(Session, 'findOne').mockImplementation(async (query) => {
        if (query.therapist && booked) {
          return { _id: 'session_already_taken', status: 'confirmed' };
        }
        return null;
      });

      jest.spyOn(Session, 'create').mockImplementation(async (sessionData) => {
        if (booked) {
          const duplicateKeyError = new Error(
            'E11000 duplicate key error collection: sessions index: therapist_1_slotStart_1 dup key'
          );
          duplicateKeyError.code = 11000;
          throw duplicateKeyError;
        }
        booked = true;
        return {
          _id: 'session_race_winner',
          ...sessionData,
          status: 'confirmed',
        };
      });

      // Fire both requests simultaneously
      const [resClientA, resClientB] = await Promise.all([
        request(app)
          .post('/api/scheduling/book')
          .send({
            therapistId: mockTherapistId,
            slotStart: targetStart,
            slotEnd: targetEnd,
            service: { name: 'Initial Consultation', duration: 50, price: 1500 },
            clientDetails: {
              name: 'Client Alpha',
              email: 'alpha@example.com',
              phone: '9811111111',
            },
          }),
        request(app)
          .post('/api/scheduling/book')
          .send({
            therapistId: mockTherapistId,
            slotStart: targetStart,
            slotEnd: targetEnd,
            service: { name: 'Initial Consultation', duration: 50, price: 1500 },
            clientDetails: {
              name: 'Client Beta',
              email: 'beta@example.com',
              phone: '9822222222',
            },
          }),
      ]);

      const statusCodes = [resClientA.status, resClientB.status].sort();
      // Exactly ONE must succeed (201) and exactly ONE must be rejected (409 Conflict)
      expect(statusCodes).toEqual([201, 409]);

      const successfulRes = resClientA.status === 201 ? resClientA : resClientB;
      const failedRes = resClientA.status === 409 ? resClientA : resClientB;

      expect(successfulRes.body.success).toBe(true);
      expect(successfulRes.body.data.session.status).toBe('confirmed');

      expect(failedRes.body.success).toBe(false);
      expect(failedRes.body.message).toMatch(/already booked|double booking/i);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. Waitlist & Automatic Offer Flow
  // ───────────────────────────────────────────────────────────────────────────
  describe('Waitlist & Cancellation Recovery', () => {
    it('should allow a client to join the waitlist for a taken slot', async () => {
      const targetStart = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const targetEnd = new Date(Date.now() + 49 * 60 * 60 * 1000).toISOString();

      jest.spyOn(Therapist, 'findOne').mockResolvedValue(mockTherapist);
      jest.spyOn(Waitlist, 'create').mockResolvedValue({
        _id: 'waitlist_001',
        therapist: mockTherapistId,
        slotStart: new Date(targetStart),
        slotEnd: new Date(targetEnd),
        clientDetails: { name: 'Waitlist Client', email: 'waitlist@example.com', phone: '9833333333' },
        status: 'waiting',
      });

      const res = await request(app)
        .post('/api/scheduling/waitlist')
        .send({
          slug: 'dr-priya-sharma',
          slotStart: targetStart,
          slotEnd: targetEnd,
          clientDetails: {
            name: 'Waitlist Client',
            email: 'waitlist@example.com',
            phone: '9833333333',
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.waitlistEntry.status).toBe('waiting');
    });

    it('should transition waitlist entry to "offered" when a booked session is cancelled', async () => {
      const targetStart = new Date(Date.now() + 72 * 60 * 60 * 1000);
      const mockSession = {
        _id: 'session_to_cancel',
        therapist: mockTherapistId,
        slotStart: targetStart,
        slotEnd: new Date(targetStart.getTime() + 50 * 60 * 1000),
        status: 'confirmed',
        cancellationReason: '',
        cancelledAt: null,
        cancelledBy: null,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Session, 'findById').mockResolvedValue(mockSession);
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      jest.spyOn(Availability, 'findOne').mockResolvedValue({ cancellationWindowHours: 24 });

      const mockWaitlistEntry = {
        _id: 'waitlist_001',
        therapist: mockTherapistId,
        slotStart: targetStart,
        status: 'waiting',
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(Waitlist, 'findOne').mockReturnValue({
        sort: jest.fn().mockResolvedValue(mockWaitlistEntry),
      });

      const res = await request(app)
        .patch('/api/scheduling/sessions/session_to_cancel/cancel')
        .set('Authorization', `Bearer ${therapistToken}`)
        .send({ reason: 'Client requested cancellation' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockSession.status).toBe('cancelled');
      expect(mockWaitlistEntry.status).toBe('offered');
      expect(mockWaitlistEntry.save).toHaveBeenCalled();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. Therapist Availability Settings API
  // ───────────────────────────────────────────────────────────────────────────
  describe('Therapist Availability Management API', () => {
    it('should return 401 when unauthenticated', async () => {
      const res = await request(app).get('/api/scheduling/availability');
      expect(res.status).toBe(401);
    });

    it('should get or initialize availability for authenticated therapist', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      jest.spyOn(Availability, 'findOne').mockResolvedValue(null);
      jest.spyOn(Availability, 'create').mockResolvedValue({
        therapist: mockTherapistId,
        weeklySchedule: mockWeeklySchedule,
        timezone: 'Asia/Kolkata',
        bufferMinutes: 10,
        cancellationWindowHours: 24,
        blockedDates: [],
      });

      const res = await request(app)
        .get('/api/scheduling/availability')
        .set('Authorization', `Bearer ${therapistToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.availability.timezone).toBe('Asia/Kolkata');
    });

    it('should update availability settings for therapist', async () => {
      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      const mockAvail = {
        therapist: mockTherapistId,
        weeklySchedule: mockWeeklySchedule,
        bufferTimeMinutes: 15,
        cancellationWindowHours: 48,
        timezone: 'Asia/Kolkata',
      };
      jest.spyOn(Availability, 'findOneAndUpdate').mockResolvedValue(mockAvail);

      const res = await request(app)
        .put('/api/scheduling/availability')
        .set('Authorization', `Bearer ${therapistToken}`)
        .send({
          bufferTimeMinutes: 15,
          cancellationWindowHours: 48,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.availability.bufferTimeMinutes).toBe(15);
      expect(res.body.data.availability.cancellationWindowHours).toBe(48);
    });
  });
});
