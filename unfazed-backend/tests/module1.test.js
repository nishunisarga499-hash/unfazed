const request = require('supertest');
const app = require('../src/app');
const { slugify } = require('../src/utils/slugify');
const generateToken = require('../src/utils/generateToken');
const { sendSuccess, sendError } = require('../src/utils/apiResponse');

describe('Module 1: Unit & Integration Tests', () => {
  describe('GET /api/health', () => {
    it('should return 200 and healthy status', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('ok');
    });
  });

  describe('Utility: slugify', () => {
    it('should convert therapist name to a url-friendly lowercase slug', () => {
      expect(slugify('Dr. Priya Sharma')).toBe('dr-priya-sharma');
      expect(slugify('Dr. Amit K. Patel, Ph.D.')).toBe('dr-amit-k-patel-phd');
      expect(slugify('  Ananya   Chatterjee  ')).toBe('ananya-chatterjee');
    });
  });

  describe('Utility: generateToken', () => {
    it('should generate a valid JWT string', () => {
      process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
      const token = generateToken({ id: 'user123', role: 'therapist' });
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
        .send({ email: 'bad-email' });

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
          email: 'test@example.com',
          password: 'simple', // lacks uppercase & number & min 8 chars
          role: 'therapist',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Auth Guard: /api/therapist/profile', () => {
    it('should return 401 when no token is provided', async () => {
      const res = await request(app).get('/api/therapist/profile');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toBe('No token provided');
    });
  });

  describe('404 Route handling', () => {
    it('should return 404 for unknown routes', async () => {
      const res = await request(app).get('/api/unknown-endpoint-xyz');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });
});
