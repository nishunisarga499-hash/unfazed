const request = require('supertest');
const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const User = require('../src/models/User');
const { slugify, isValidSlug } = require('../src/utils/slugify');
const generateToken = require('../src/utils/generateToken');
const { sendSuccess, sendError } = require('../src/utils/apiResponse');

describe('Module 1: Authentication & Therapist Profile Tests', () => {
  describe('GET /api/health', () => {
    it('should return 200 and healthy status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ok');
    });
  });

  describe('Utility: slugify and isValidSlug', () => {
    it('should convert therapist name to a url-friendly lowercase slug', () => {
      expect(slugify('Dr. Priya Sharma')).toBe('dr-priya-sharma');
      expect(slugify('Dr. Amit K. Patel, Ph.D.')).toBe('dr-amit-k-patel-phd');
      expect(slugify('  Ananya   Chatterjee  ')).toBe('ananya-chatterjee');
      expect(slugify('Dr---Rajesh___Kumar')).toBe('dr-rajesh-kumar');
    });

    it('should correctly validate slug formatting', () => {
      expect(isValidSlug('dr-priya-sharma')).toBe(true);
      expect(isValidSlug('ananya-123')).toBe(true);
      expect(isValidSlug('dr')).toBe(false); // too short (< 3)
      expect(isValidSlug('dr_priya')).toBe(false); // underscores not allowed in valid slugs
      expect(isValidSlug('dr.priya')).toBe(false);
      expect(isValidSlug('-dr-priya-')).toBe(false);
    });
  });

  describe('Utility: generateToken', () => {
    it('should generate a valid 3-part JWT string', () => {
      process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
      const token = generateToken({ id: 'therapist_id_123', role: 'therapist' });
      expect(typeof token).toBe('string');
      expect(token.split('.').length).toBe(3);
    });
  });

  describe('API Envelope: sendSuccess and sendError', () => {
    it('should format responses with consistent envelope', () => {
      const mockRes = {
        statusCode: 200,
        status(code) {
          this.statusCode = code;
          return this;
        },
        json(payload) {
          this.payload = payload;
          return this;
        },
      };

      sendSuccess(mockRes, { message: 'Loaded', data: { id: 1 } });
      expect(mockRes.payload.success).toBe(true);
      expect(mockRes.payload.message).toBe('Loaded');
      expect(mockRes.payload.data).toEqual({ id: 1 });

      sendError(mockRes, { statusCode: 400, message: 'Invalid', errors: ['err1'] });
      expect(mockRes.statusCode).toBe(400);
      expect(mockRes.payload.success).toBe(false);
      expect(mockRes.payload.message).toBe('Invalid');
      expect(mockRes.payload.errors).toEqual(['err1']);
    });
  });

  describe('Validation: POST /api/auth/register', () => {
    it('should reject registration when required fields are missing', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ email: 'invalid-email' });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('Validation failed');
      expect(Array.isArray(res.body.errors)).toBe(true);
    });

    it('should reject invalid password format', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Test Therapist',
          email: 'priya@example.com',
          password: 'simple', // lacks uppercase & number & min 8 chars
          role: 'therapist',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });

    it('should reject invalid Indian phone number', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Dr. Priya',
          email: 'priya@example.com',
          password: 'Password@123',
          phone: '12345', // invalid
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Validation: POST /api/auth/login', () => {
    it('should reject login with missing credentials', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({});

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Auth Guard: /api/therapists/me', () => {
    it('should return 401 when no token is provided', async () => {
      const res = await request(app).get('/api/therapists/me');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('No token provided');
    });

    it('should return 401 when malformed token is provided', async () => {
      const res = await request(app)
        .get('/api/therapists/me')
        .set('Authorization', 'Bearer invalid-token-string');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Slug Availability: GET /api/therapists/check-slug/:slug', () => {
    it('should check slug format validity and availability', async () => {
      // Mock Therapist.findOne to return null (available)
      const findOneSpy = jest.spyOn(Therapist, 'findOne').mockResolvedValue(null);

      const res = await request(app).get('/api/therapists/check-slug/dr-priya-sharma');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.available).toBe(true);
      expect(res.body.data.slug).toBe('dr-priya-sharma');

      findOneSpy.mockRestore();
    });

    it('should report invalid format for malformed slugs', async () => {
      const res = await request(app).get('/api/therapists/check-slug/ab');
      expect(res.status).toBe(200);
      expect(res.body.data.available).toBe(false);
    });
  });

  describe('Full End-to-End Therapist Workflow (Completion Test)', () => {
    const mockTherapist = {
      _id: '64b1f2e3d4c5a6b7c8d9e0f1',
      name: 'Dr. Priya Sharma',
      email: 'priya.sharma@example.com',
      password: 'hashed_password_123',
      role: 'therapist',
      slug: 'dr-priya-sharma',
      phone: '9876543210',
      city: 'Mumbai',
      bio: 'Licensed Clinical Psychologist with 8+ years experience in CBT and anxiety disorders.',
      specialization: ['Anxiety', 'Depression', 'Trauma'],
      languages: ['English', 'Hindi'],
      services: [
        {
          _id: 'srv1',
          name: 'Initial Consultation',
          description: '50-minute clinical intake session.',
          duration: 50,
          price: 1500,
        },
        {
          _id: 'srv2',
          name: 'CBT Follow-up',
          description: 'Cognitive behavioral therapy session.',
          duration: 50,
          price: 1500,
        },
      ],
      profilePhoto: 'https://example.com/priya.jpg',
      subscriptionTier: 'free',
      isActive: true,
      comparePassword: jest.fn().mockResolvedValue(true),
      save: jest.fn().mockResolvedValue(true),
      toJSON() {
        const { password, ...rest } = this;
        return rest;
      },
    };

    it('Step 1: Therapist registers successfully', async () => {
      jest.spyOn(Therapist, 'findOne').mockResolvedValue(null);
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      jest.spyOn(Therapist, 'create').mockResolvedValue({
        ...mockTherapist,
      });

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: 'Dr. Priya Sharma',
          email: 'priya.sharma@example.com',
          password: 'Password@123',
          phone: '9876543210',
          city: 'Mumbai',
          role: 'therapist',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.name).toBe('Dr. Priya Sharma');
      expect(res.body.data.user.slug).toBe('dr-priya-sharma');
      expect(res.body.data.user.password).toBeUndefined(); // Password hash must NEVER be exposed

      Therapist.findOne.mockRestore();
      User.findOne.mockRestore();
      Therapist.create.mockRestore();
    });

    it('Step 2: Therapist logs in and receives JWT token', async () => {
      jest.spyOn(Therapist, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(mockTherapist),
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'priya.sharma@example.com',
          password: 'Password@123',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe('priya.sharma@example.com');
      expect(res.body.data.user.password).toBeUndefined();

      Therapist.findOne.mockRestore();
    });

    it('Step 3: Authenticated therapist edits profile and adds services', async () => {
      process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
      const token = generateToken({ id: mockTherapist._id, role: 'therapist' });

      jest.spyOn(Therapist, 'findById').mockResolvedValue(mockTherapist);
      jest.spyOn(Therapist, 'findOne').mockResolvedValue(null); // No collision on new slug

      const res = await request(app)
        .put('/api/therapists/me')
        .set('Authorization', `Bearer ${token}`)
        .send({
          bio: 'Updated bio: Specializing in compassionate, evidence-based care.',
          specialization: ['Anxiety', 'Burnout', 'Work Stress'],
          languages: ['English', 'Hindi', 'Marathi'],
          services: [
            {
              name: 'Individual Virtual Therapy',
              description: 'Online consultation via secure video link.',
              duration: 50,
              price: 1800,
            },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockTherapist.save).toHaveBeenCalled();

      Therapist.findById.mockRestore();
      Therapist.findOne.mockRestore();
    });

    it('Step 4: Public client accesses public profile via unique slug without login', async () => {
      const publicSelectChain = {
        select: jest.fn().mockResolvedValue({
          name: mockTherapist.name,
          slug: mockTherapist.slug,
          bio: mockTherapist.bio,
          specialization: mockTherapist.specialization,
          languages: mockTherapist.languages,
          services: mockTherapist.services,
          profilePhoto: mockTherapist.profilePhoto,
          city: mockTherapist.city,
          subscriptionTier: mockTherapist.subscriptionTier,
        }),
      };

      jest.spyOn(Therapist, 'findOne').mockReturnValue(publicSelectChain);

      const res = await request(app).get('/api/therapists/public/dr-priya-sharma');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.therapist.name).toBe('Dr. Priya Sharma');
      expect(res.body.data.therapist.slug).toBe('dr-priya-sharma');
      expect(res.body.data.therapist.services.length).toBeGreaterThan(0);
      expect(res.body.data.therapist.languages).toContain('English');
      expect(res.body.data.therapist.password).toBeUndefined();

      Therapist.findOne.mockRestore();
    });
  });
});
