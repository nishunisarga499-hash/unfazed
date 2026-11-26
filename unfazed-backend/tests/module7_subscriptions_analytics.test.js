const request = require('supertest');
const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const User = require('../src/models/User');
const Client = require('../src/models/Client');
const Session = require('../src/models/Session');
const Payment = require('../src/models/Payment');
const SubscriptionTierConfig = require('../src/models/SubscriptionTierConfig');
const generateToken = require('../src/utils/generateToken');
const { canAccess } = require('../src/services/entitlementService');

describe('Module 7: Subscription Tiers, Entitlements and Analytics Tests', () => {
  const freeTherapistId = '64b1f2e3d4c5a6b7c8d9e0f1';
  const proTherapistId = '64b1f2e3d4c5a6b7c8d9e0f2';

  let tokenFreeTherapist;
  let tokenProTherapist;

  const mockFreeTherapist = {
    _id: freeTherapistId,
    name: 'Dr. Free Tier',
    email: 'free@example.com',
    role: 'therapist',
    subscriptionTier: 'free',
    subscriptionStatus: 'active',
    isActive: true,
    save: jest.fn().mockResolvedValue(true),
  };

  const mockProTherapist = {
    _id: proTherapistId,
    name: 'Dr. Pro Tier',
    email: 'pro@example.com',
    role: 'therapist',
    subscriptionTier: 'pro',
    subscriptionStatus: 'active',
    isActive: true,
    save: jest.fn().mockResolvedValue(true),
  };

  const freeTierConfig = {
    tierId: 'free',
    name: 'Starter Solo',
    activeClientLimit: 3,
    allowedNoteTemplates: ['general'],
    analyticsAccessLevel: 'basic',
    features: {
      exportNotes: false,
      multiSessionPackages: false,
    },
    bulletPoints: ['Up to 3 active clients', 'Basic notes'],
  };

  const proTierConfig = {
    tierId: 'pro',
    name: 'Professional Practice',
    activeClientLimit: 25,
    allowedNoteTemplates: ['general', 'soap', 'dap'],
    analyticsAccessLevel: 'advanced',
    features: {
      exportNotes: true,
      multiSessionPackages: true,
    },
    bulletPoints: ['Up to 25 active clients', 'SOAP & DAP notes', 'Revenue charts'],
  };

  const makeQuery = (data) => {
    const p = Promise.resolve(data);
    p.select = jest.fn().mockReturnValue(Promise.resolve(data));
    p.sort = jest.fn().mockReturnValue(Promise.resolve(data));
    p.lean = jest.fn().mockReturnValue(Promise.resolve(data));
    return p;
  };

  beforeAll(() => {
    process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
    tokenFreeTherapist = generateToken({ id: freeTherapistId, role: 'therapist' });
    tokenProTherapist = generateToken({ id: proTherapistId, role: 'therapist' });
  });

  beforeEach(() => {
    // Default safe mocks to prevent Mongoose buffer timeouts when DB is disconnected
    jest.spyOn(Client, 'countDocuments').mockResolvedValue(2);
    jest.spyOn(Session, 'countDocuments').mockResolvedValue(0);
    jest.spyOn(Payment, 'aggregate').mockResolvedValue([]);
    jest.spyOn(Session, 'aggregate').mockResolvedValue([]);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ── 1. UNIT TESTS FOR canAccess() CENTRALIZED ENTITLEMENT ENGINE ─────────────
  describe('Centralized Entitlement Service (canAccess)', () => {
    test('enforces active client limits for Free tier (allowed under 3, blocked at 3)', async () => {
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockFreeTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(freeTierConfig);

      // Scenario A: Currently 2 active clients -> Allowed to add 3rd
      jest.spyOn(Client, 'countDocuments').mockResolvedValueOnce(2);
      const decisionAllowed = await canAccess(freeTherapistId, 'clients:create');
      expect(decisionAllowed.allowed).toBe(true);
      expect(decisionAllowed.currentUsage).toBe(2);
      expect(decisionAllowed.limit).toBe(3);

      // Scenario B: Currently 3 active clients -> Blocked with upgrade suggestion
      jest.spyOn(Client, 'countDocuments').mockResolvedValueOnce(3);
      const decisionBlocked = await canAccess(freeTherapistId, 'clients:create');
      expect(decisionBlocked.allowed).toBe(false);
      expect(decisionBlocked.currentUsage).toBe(3);
      expect(decisionBlocked.limit).toBe(3);
      expect(decisionBlocked.upgradeSuggestion?.suggestedTier).toBe('pro');
      expect(decisionBlocked.reason).toMatch(/limit of 3 active clients/i);
    });

    test('restricts note templates based on subscription tier', async () => {
      // Free therapist
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockFreeTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(freeTierConfig);

      // General note is allowed on Free tier
      const generalCheck = await canAccess(freeTherapistId, 'notes:template', { templateType: 'general' });
      expect(generalCheck.allowed).toBe(true);

      // SOAP note is blocked on Free tier
      const soapCheck = await canAccess(freeTherapistId, 'notes:template', { templateType: 'soap' });
      expect(soapCheck.allowed).toBe(false);
      expect(soapCheck.upgradeSuggestion?.suggestedTier).toBe('pro');

      // DAP note is blocked on Free tier
      const dapCheck = await canAccess(freeTherapistId, 'notes:template', { templateType: 'dap' });
      expect(dapCheck.allowed).toBe(false);
    });

    test('allows SOAP and DAP note templates on Pro tier', async () => {
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockProTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(proTierConfig);

      const soapCheck = await canAccess(proTherapistId, 'notes:template', { templateType: 'soap' });
      expect(soapCheck.allowed).toBe(true);

      const dapCheck = await canAccess(proTherapistId, 'notes:template', { templateType: 'dap' });
      expect(dapCheck.allowed).toBe(true);
    });

    test('controls analytics access levels (basic summary vs advanced charts)', async () => {
      // Free tier
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockFreeTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(freeTierConfig);

      const viewCheck = await canAccess(freeTherapistId, 'analytics:view');
      expect(viewCheck.allowed).toBe(true);

      const revenueTrendCheck = await canAccess(freeTherapistId, 'analytics:revenue');
      expect(revenueTrendCheck.allowed).toBe(false);
      expect(revenueTrendCheck.upgradeSuggestion?.suggestedTier).toBe('pro');

      const noshowCheck = await canAccess(freeTherapistId, 'analytics:noshow');
      expect(noshowCheck.allowed).toBe(false);

      // Pro tier
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockProTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(proTierConfig);

      const proRevenueCheck = await canAccess(proTherapistId, 'analytics:revenue');
      expect(proRevenueCheck.allowed).toBe(true);

      const proNoshowCheck = await canAccess(proTherapistId, 'analytics:noshow');
      expect(proNoshowCheck.allowed).toBe(true);
    });
  });

  // ── 2. SUBSCRIPTION PLANS & UPGRADE ENDPOINTS ──────────────────────────────
  describe('Subscription Plans Endpoints', () => {
    test('GET /api/subscriptions/plans returns list of active tiers', async () => {
      jest.spyOn(SubscriptionTierConfig, 'find').mockReturnValue({
        sort: jest.fn().mockReturnValue(Promise.resolve([freeTierConfig, proTierConfig])),
      });

      const res = await request(app).get('/api/subscriptions/plans');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.plans)).toBe(true);
      expect(res.body.data.plans.length).toBe(2);
    });

    test('GET /api/subscriptions/current returns active plan and current client count', async () => {
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockFreeTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(freeTierConfig);
      jest.spyOn(Client, 'countDocuments').mockResolvedValue(2);

      const res = await request(app)
        .get('/api/subscriptions/current')
        .set('Authorization', `Bearer ${tokenFreeTherapist}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.subscription.tier).toBe('free');
      expect(res.body.data.subscription.usage.activeClients).toBe(2);
      expect(res.body.data.subscription.usage.clientLimit).toBe(3);
    });

    test('POST /api/subscriptions/upgrade simulates instant tier upgrade', async () => {
      const therapistDoc = {
        ...mockFreeTherapist,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(therapistDoc));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(proTierConfig);
      jest.spyOn(Client, 'countDocuments').mockResolvedValue(2);

      const res = await request(app)
        .post('/api/subscriptions/upgrade')
        .set('Authorization', `Bearer ${tokenFreeTherapist}`)
        .send({ targetTier: 'pro', billingCycle: 'monthly' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.tier).toBe('pro');
      expect(therapistDoc.save).toHaveBeenCalled();
    });
  });

  // ── 3. ANALYTICS AGGREGATION & ENTITLEMENT GATING ───────────────────────────
  describe('Analytics Aggregation Endpoints', () => {
    test('GET /api/analytics/overview returns calculated DB metrics and entitlement info', async () => {
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockFreeTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(freeTierConfig);
      jest.spyOn(Client, 'countDocuments').mockResolvedValue(2);

      jest.spyOn(Payment, 'aggregate').mockResolvedValue([
        { _id: null, total: 4500, count: 3 },
      ]);
      jest.spyOn(Session, 'aggregate').mockResolvedValue([
        { _id: 'completed', count: 3 },
        { _id: 'cancelled', count: 1 },
      ]);

      const res = await request(app)
        .get('/api/analytics/overview')
        .set('Authorization', `Bearer ${tokenFreeTherapist}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.metrics.totalRevenue).toBe(4500);
      expect(res.body.data.metrics.activeClients).toBe(2);
      expect(res.body.data.metrics.completedSessions).toBe(3);
    });

    test('GET /api/analytics/revenue-trend blocks Free tier with 403 and upgrade suggestion', async () => {
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockFreeTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(freeTierConfig);

      const res = await request(app)
        .get('/api/analytics/revenue-trend')
        .set('Authorization', `Bearer ${tokenFreeTherapist}`);

      expect(res.status).toBe(403);
      expect(res.body.data.upgradeRequired).toBe(true);
      expect(res.body.data.upgradeSuggestion?.suggestedTier).toBe('pro');
    });

    test('GET /api/analytics/revenue-trend succeeds on Pro tier with aggregated monthly trend', async () => {
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockProTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(proTierConfig);

      jest.spyOn(Payment, 'aggregate').mockResolvedValue([
        { _id: { year: 2026, month: 10 }, revenue: 24000, transactionCount: 16 },
        { _id: { year: 2026, month: 11 }, revenue: 18000, transactionCount: 12 },
      ]);

      const res = await request(app)
        .get('/api/analytics/revenue-trend')
        .set('Authorization', `Bearer ${tokenProTherapist}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.trend)).toBe(true);
      expect(res.body.data.trend.length).toBe(2);
      expect(res.body.data.trend[0].revenue).toBe(24000);
    });

    test('GET /api/analytics/sessions-breakdown computes attendance & no-show rate', async () => {
      jest.spyOn(Therapist, 'findById').mockImplementation(() => makeQuery(mockProTherapist));
      jest.spyOn(SubscriptionTierConfig, 'findOne').mockResolvedValue(proTierConfig);

      jest.spyOn(Session, 'aggregate').mockResolvedValue([
        { _id: 'completed', count: 18 },
        { _id: 'no-show', count: 2 },
      ]);

      const res = await request(app)
        .get('/api/analytics/sessions-breakdown')
        .set('Authorization', `Bearer ${tokenProTherapist}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalSessions).toBe(20);
      expect(res.body.data.breakdown.length).toBe(2);
    });
  });
});
