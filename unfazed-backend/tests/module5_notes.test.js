const request = require('supertest');
const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const User = require('../src/models/User');
const Client = require('../src/models/Client');
const Session = require('../src/models/Session');
const SessionNote = require('../src/models/SessionNote');
const generateToken = require('../src/utils/generateToken');

describe('Module 5: Clinical Documentation & Notes Security Tests', () => {
  const therapistAId = '64b1f2e3d4c5a6b7c8d9e0f1';
  const therapistBId = '64b1f2e3d4c5a6b7c8d9e0f2';
  const clientUserAId = '64b1f2e3d4c5a6b7c8d9e0f3';
  const clientUserBId = '64b1f2e3d4c5a6b7c8d9e0f4';
  const clientRecordAId = '64b1f2e3d4c5a6b7c8d9e0f5';
  const clientRecordBId = '64b1f2e3d4c5a6b7c8d9e0f6';
  const sessionId = '64b1f2e3d4c5a6b7c8d9e0f7';

  let tokenTherapistA;
  let tokenTherapistB;
  let tokenClientA;
  let tokenClientB;

  const mockTherapistA = {
    _id: therapistAId,
    name: 'Dr. Priya Sharma',
    email: 'priya.sharma@example.com',
    role: 'therapist',
    slug: 'dr-priya-sharma',
    subscriptionTier: 'standard',
    isActive: true,
  };

  const mockTherapistB = {
    _id: therapistBId,
    name: 'Dr. Amit Patel',
    email: 'amit.patel@example.com',
    role: 'therapist',
    slug: 'dr-amit-patel',
    subscriptionTier: 'standard',
    isActive: true,
  };

  const mockClientUserA = {
    _id: clientUserAId,
    name: 'Ananya Sen',
    email: 'ananya.sen@example.com',
    role: 'client',
    isActive: true,
  };

  const mockClientUserB = {
    _id: clientUserBId,
    name: 'Rohan Mehta',
    email: 'rohan.mehta@example.com',
    role: 'client',
    isActive: true,
  };

  const mockClientRecordA = {
    _id: clientRecordAId,
    therapist: therapistAId,
    user: clientUserAId,
    name: 'Ananya Sen',
    email: 'ananya.sen@example.com',
    phone: '9876543210',
    status: 'active',
  };

  const mockClientRecordB = {
    _id: clientRecordBId,
    therapist: therapistBId,
    user: clientUserBId,
    name: 'Rohan Mehta',
    email: 'rohan.mehta@example.com',
    phone: '9123456780',
    status: 'active',
  };

  const mockSession = {
    _id: sessionId,
    therapist: therapistAId,
    client: clientUserAId,
    clientRecord: clientRecordAId,
    slotStart: new Date('2026-11-20T10:00:00.000Z'),
    slotEnd: new Date('2026-11-20T10:50:00.000Z'),
    service: { name: 'Individual Therapy', duration: 50, price: 1500 },
    status: 'completed',
  };

  const privateNoteA = {
    _id: '64b1f2e3d4c5a6b7c8d9e0a1',
    therapist: therapistAId,
    client: mockClientRecordA,
    session: mockSession,
    title: 'Diagnostic Formulation & Transference Observations',
    visibility: 'private',
    templateType: 'soap',
    content: { type: 'doc', content: [{ type: 'paragraph', text: 'Internal observation' }] },
    htmlContent: '<p>Internal clinical notes: Client exhibits mild anxiety signs.</p>',
    summary: 'Clinical assessment - internal observation',
    tags: ['anxiety', 'intake'],
    isLocked: false,
    version: 1,
    history: [],
    createdAt: new Date('2026-11-20T11:00:00.000Z'),
  };

  const sharedNoteA = {
    _id: '64b1f2e3d4c5a6b7c8d9e0a2',
    therapist: therapistAId,
    client: mockClientRecordA,
    session: mockSession,
    title: 'Session Takeaways & Grounding Exercises',
    visibility: 'shared',
    templateType: 'dap',
    content: { type: 'doc', content: [{ type: 'paragraph', text: 'Practice 4-7-8 breathing daily' }] },
    htmlContent: '<p>Practice 4-7-8 breathing exercises daily for 5 minutes before bed.</p>',
    summary: 'Daily breathing and grounding protocol',
    tags: ['homework', 'mindfulness'],
    isLocked: false,
    version: 1,
    history: [],
    createdAt: new Date('2026-11-20T11:30:00.000Z'),
  };

  beforeAll(() => {
    process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
    tokenTherapistA = generateToken({ id: therapistAId, role: 'therapist' });
    tokenTherapistB = generateToken({ id: therapistBId, role: 'therapist' });
    tokenClientA = generateToken({ id: clientUserAId, role: 'client' });
    tokenClientB = generateToken({ id: clientUserBId, role: 'client' });
  });

  beforeEach(() => {
    // Default authentication resolution
    jest.spyOn(Therapist, 'findById').mockImplementation(async (id) => {
      if (id === therapistAId) return mockTherapistA;
      if (id === therapistBId) return mockTherapistB;
      return null;
    });

    jest.spyOn(User, 'findById').mockImplementation(async (id) => {
      if (id === clientUserAId) return mockClientUserA;
      if (id === clientUserBId) return mockClientUserB;
      return null;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 1. Authentication & Route Guards
  // ───────────────────────────────────────────────────────────────────────────
  describe('Authentication & Base Route Guards', () => {
    it('should reject unauthenticated request to /api/notes (401)', async () => {
      const res = await request(app).get('/api/notes');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('should return available note templates (SOAP, DAP, Blank) with tier accessibility', async () => {
      const res = await request(app)
        .get('/api/notes/templates')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.templates).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: 'blank', isAccessible: true }),
          expect.objectContaining({ id: 'soap', isAccessible: true }),
          expect.objectContaining({ id: 'dap', isAccessible: true }),
        ])
      );
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 2. Role-Based Mutations (Therapist Only vs Client Forbidden)
  // ───────────────────────────────────────────────────────────────────────────
  describe('Role-Based Mutation Security (Therapist-Only Operations)', () => {
    it('should allow therapist to create a private SOAP clinical note', async () => {
      jest.spyOn(Client, 'findOne').mockResolvedValue(mockClientRecordA);
      jest.spyOn(Session, 'findOne').mockResolvedValue(mockSession);

      const createdNote = {
        ...privateNoteA,
        _id: 'new_note_001',
      };

      jest.spyOn(SessionNote, 'create').mockResolvedValue(createdNote);
      jest.spyOn(SessionNote, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(createdNote),
        }),
      });

      const res = await request(app)
        .post('/api/notes')
        .set('Authorization', `Bearer ${tokenTherapistA}`)
        .send({
          clientId: clientRecordAId,
          sessionId: sessionId,
          title: 'Initial SOAP Evaluation',
          visibility: 'private',
          templateType: 'soap',
          content: { type: 'doc', content: [] },
          htmlContent: '<h2>Subjective (S)</h2><p>Client reports feeling overwhelmed.</p>',
          summary: 'Initial assessment',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.note.title).toBe(privateNoteA.title);
    });

    it('should reject note creation by a client token with 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/notes')
        .set('Authorization', `Bearer ${tokenClientA}`)
        .send({
          clientId: clientRecordAId,
          title: 'Client trying to write notes',
          visibility: 'shared',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/therapist/i);
    });

    it('should reject note update by a client token with 403 Forbidden', async () => {
      const res = await request(app)
        .put('/api/notes/64b1f2e3d4c5a6b7c8d9e0a1')
        .set('Authorization', `Bearer ${tokenClientA}`)
        .send({ title: 'Tampered title' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should reject note deletion by a client token with 403 Forbidden', async () => {
      const res = await request(app)
        .delete('/api/notes/64b1f2e3d4c5a6b7c8d9e0a1')
        .set('Authorization', `Bearer ${tokenClientA}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('should reject locking a note by a client token with 403 Forbidden', async () => {
      const res = await request(app)
        .patch('/api/notes/64b1f2e3d4c5a6b7c8d9e0a1/lock')
        .set('Authorization', `Bearer ${tokenClientA}`)
        .send({ lock: true });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 3. Therapist Practice Isolation & Note Management
  // ───────────────────────────────────────────────────────────────────────────
  describe('Therapist Practice Isolation & Edit/Lock Behavior', () => {
    it('should prevent Therapist B from accessing or updating Therapist A\'s client note (404/Isolated)', async () => {
      jest.spyOn(SessionNote, 'findOne').mockResolvedValue(null);

      const res = await request(app)
        .put('/api/notes/64b1f2e3d4c5a6b7c8d9e0a1')
        .set('Authorization', `Bearer ${tokenTherapistB}`)
        .send({ title: 'Unauthorized edit' });

      expect(res.status).toBe(404);
      expect(res.body.message).toMatch(/not found/i);
    });

    it('should allow therapist to update note, archiving previous version to history', async () => {
      const mockExisting = {
        ...privateNoteA,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(SessionNote, 'findOne').mockResolvedValue(mockExisting);
      jest.spyOn(SessionNote, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue({
            ...mockExisting,
            title: 'Updated SOAP Evaluation',
            version: 2,
          }),
        }),
      });

      const res = await request(app)
        .put(`/api/notes/${privateNoteA._id}`)
        .set('Authorization', `Bearer ${tokenTherapistA}`)
        .send({
          title: 'Updated SOAP Evaluation',
          content: { type: 'doc', content: [{ type: 'paragraph', text: 'Updated content' }] },
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(mockExisting.version).toBe(2);
      expect(mockExisting.history.length).toBe(1);
    });

    it('should prevent editing or deleting a locked note', async () => {
      const lockedNote = {
        ...privateNoteA,
        isLocked: true,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(SessionNote, 'findOne').mockResolvedValue(lockedNote);

      const resEdit = await request(app)
        .put(`/api/notes/${privateNoteA._id}`)
        .set('Authorization', `Bearer ${tokenTherapistA}`)
        .send({ title: 'Attempted edit on locked note' });

      expect(resEdit.status).toBe(400);
      expect(resEdit.body.message).toMatch(/locked and finalized/i);

      const resDelete = await request(app)
        .delete(`/api/notes/${privateNoteA._id}`)
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(resDelete.status).toBe(400);
      expect(resDelete.body.message).toMatch(/locked notes cannot be deleted/i);
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 4. CRITICAL SECURITY REQUIREMENT: Zero-Leakage Access Control for Clients
  // ───────────────────────────────────────────────────────────────────────────
  describe('CRITICAL SECURITY REQUIREMENT: Backend Access Control & Zero-Leakage for Client Tokens', () => {
    it('Therapist token fetches all notes (both private and shared returned)', async () => {
      const mockNotes = [privateNoteA, sharedNoteA];
      jest.spyOn(SessionNote, 'find').mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                populate: jest.fn().mockReturnValue({
                  populate: jest.fn().mockResolvedValue(mockNotes),
                }),
              }),
            }),
          }),
        }),
      });
      jest.spyOn(SessionNote, 'countDocuments').mockResolvedValue(2);

      const res = await request(app)
        .get('/api/notes')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.notes.length).toBe(2);
      const visibilities = res.body.data.notes.map((n) => n.visibility);
      expect(visibilities).toContain('private');
      expect(visibilities).toContain('shared');
    });

    it('Client token GET /api/notes MUST ONLY return shared notes — private notes NEVER returned', async () => {
      // Mock Client lookup resolving clientUserA to clientRecordA
      jest.spyOn(Client, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([{ _id: clientRecordAId }]),
      });

      // When client queries, filter { client: { $in: [clientRecordAId] }, visibility: 'shared' }
      // Mock db returning ONLY shared notes
      jest.spyOn(SessionNote, 'find').mockImplementation((filter) => {
        // Enforce that filter strictly mandates visibility === 'shared'
        expect(filter.visibility).toBe('shared');
        return {
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                populate: jest.fn().mockReturnValue({
                  populate: jest.fn().mockReturnValue({
                    populate: jest.fn().mockResolvedValue([sharedNoteA]),
                  }),
                }),
              }),
            }),
          }),
        };
      });
      jest.spyOn(SessionNote, 'countDocuments').mockResolvedValue(1);

      const res = await request(app)
        .get('/api/notes')
        .set('Authorization', `Bearer ${tokenClientA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.notes.length).toBe(1);
      expect(res.body.data.notes[0].visibility).toBe('shared');
      expect(res.body.data.notes[0]._id).toBe(sharedNoteA._id);

      // Verify no private notes leaked
      const privateLeaks = res.body.data.notes.filter((n) => n.visibility === 'private');
      expect(privateLeaks.length).toBe(0);
    });

    it('Client token GET /api/notes?visibility=private is overridden by backend to shared', async () => {
      jest.spyOn(Client, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([{ _id: clientRecordAId }]),
      });

      jest.spyOn(SessionNote, 'find').mockImplementation((filter) => {
        // Must be 'shared' despite query param asking for 'private'
        expect(filter.visibility).toBe('shared');
        return {
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                populate: jest.fn().mockReturnValue({
                  populate: jest.fn().mockReturnValue({
                    populate: jest.fn().mockResolvedValue([sharedNoteA]),
                  }),
                }),
              }),
            }),
          }),
        };
      });
      jest.spyOn(SessionNote, 'countDocuments').mockResolvedValue(1);

      const res = await request(app)
        .get('/api/notes?visibility=private')
        .set('Authorization', `Bearer ${tokenClientA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.notes.every((n) => n.visibility === 'shared')).toBe(true);
    });

    it('Client token GET /api/notes/:id for a private note returns 404 Not Found (Zero Leakage)', async () => {
      // Query with { _id: id, visibility: 'shared' } finds nothing
      jest.spyOn(SessionNote, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockResolvedValue(null),
          }),
        }),
      });

      const res = await request(app)
        .get(`/api/notes/${privateNoteA._id}`)
        .set('Authorization', `Bearer ${tokenClientA}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not found/i);
      // Ensure error message does NOT reveal "Note is private"
      expect(res.body.message).not.toMatch(/private/i);
    });

    it('Client token GET /api/notes/:id for a shared note returns 200 OK', async () => {
      jest.spyOn(Client, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([{ _id: clientRecordAId }]),
      });

      jest.spyOn(SessionNote, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockResolvedValue(sharedNoteA),
          }),
        }),
      });

      const res = await request(app)
        .get(`/api/notes/${sharedNoteA._id}`)
        .set('Authorization', `Bearer ${tokenClientA}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.note.title).toBe(sharedNoteA.title);
      expect(res.body.data.note.visibility).toBe('shared');
    });

    it('Client token attempting to view another client\'s shared note returns 404 Not Found', async () => {
      // Client B attempts to fetch Client A's shared note
      jest.spyOn(Client, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([{ _id: clientRecordBId }]),
      });

      jest.spyOn(SessionNote, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockResolvedValue(sharedNoteA), // Belongs to clientRecordAId
          }),
        }),
      });

      const res = await request(app)
        .get(`/api/notes/${sharedNoteA._id}`)
        .set('Authorization', `Bearer ${tokenClientB}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/not found/i);
    });

    it('Sub-resource lookup: GET /api/notes/session/:sessionId enforces visibility: shared for clients', async () => {
      jest.spyOn(Client, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([{ _id: clientRecordAId }]),
      });

      jest.spyOn(SessionNote, 'find').mockImplementation((filter) => {
        expect(filter.visibility).toBe('shared');
        return {
          sort: jest.fn().mockReturnValue({
            populate: jest.fn().mockResolvedValue([sharedNoteA]),
          }),
        };
      });

      const res = await request(app)
        .get(`/api/notes/session/${sessionId}`)
        .set('Authorization', `Bearer ${tokenClientA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.notes.length).toBe(1);
      expect(res.body.data.notes[0].visibility).toBe('shared');
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // 5. COMPLETION TEST: Full Demonstration of Visibility Segregation
  // ───────────────────────────────────────────────────────────────────────────
  describe('COMPLETION TEST: End-to-End Visibility Segregation Demonstration', () => {
    it('Therapist can view private and shared notes, but client can ONLY retrieve shared notes', async () => {
      // 1. Therapist creates a private session note
      jest.spyOn(Client, 'findOne').mockResolvedValue(mockClientRecordA);
      jest.spyOn(Session, 'findOne').mockResolvedValue(mockSession);
      jest.spyOn(SessionNote, 'create').mockResolvedValue(privateNoteA);
      jest.spyOn(SessionNote, 'findById').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(privateNoteA),
        }),
      });

      const therapistCreateRes = await request(app)
        .post('/api/notes')
        .set('Authorization', `Bearer ${tokenTherapistA}`)
        .send({
          clientId: clientRecordAId,
          sessionId: sessionId,
          title: 'Private Clinical Evaluation',
          visibility: 'private',
          templateType: 'soap',
          htmlContent: '<p>Private clinical thoughts</p>',
        });

      expect(therapistCreateRes.status).toBe(201);
      expect(therapistCreateRes.body.data.note.visibility).toBe('private');

      // 2. Therapist retrieves all notes (sees both private & shared)
      jest.spyOn(SessionNote, 'find').mockReturnValue({
        sort: jest.fn().mockReturnValue({
          skip: jest.fn().mockReturnValue({
            limit: jest.fn().mockReturnValue({
              populate: jest.fn().mockReturnValue({
                populate: jest.fn().mockReturnValue({
                  populate: jest.fn().mockResolvedValue([privateNoteA, sharedNoteA]),
                }),
              }),
            }),
          }),
        }),
      });
      jest.spyOn(SessionNote, 'countDocuments').mockResolvedValue(2);

      const therapistListRes = await request(app)
        .get('/api/notes')
        .set('Authorization', `Bearer ${tokenTherapistA}`);

      expect(therapistListRes.status).toBe(200);
      expect(therapistListRes.body.data.notes.length).toBe(2);

      // 3. Client attempts to list notes
      jest.spyOn(Client, 'find').mockReturnValue({
        select: jest.fn().mockResolvedValue([{ _id: clientRecordAId }]),
      });
      jest.spyOn(SessionNote, 'find').mockImplementation((filter) => {
        expect(filter.visibility).toBe('shared');
        return {
          sort: jest.fn().mockReturnValue({
            skip: jest.fn().mockReturnValue({
              limit: jest.fn().mockReturnValue({
                populate: jest.fn().mockReturnValue({
                  populate: jest.fn().mockReturnValue({
                    populate: jest.fn().mockResolvedValue([sharedNoteA]),
                  }),
                }),
              }),
            }),
          }),
        };
      });
      jest.spyOn(SessionNote, 'countDocuments').mockResolvedValue(1);

      const clientListRes = await request(app)
        .get('/api/notes')
        .set('Authorization', `Bearer ${tokenClientA}`);

      expect(clientListRes.status).toBe(200);
      expect(clientListRes.body.data.notes.length).toBe(1);
      expect(clientListRes.body.data.notes[0].visibility).toBe('shared');
      expect(clientListRes.body.data.notes[0]._id).toBe(sharedNoteA._id);

      // 4. Client attempts to directly fetch the private note by ID -> MUST return 404
      jest.spyOn(SessionNote, 'findOne').mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockReturnValue({
            populate: jest.fn().mockResolvedValue(null),
          }),
        }),
      });

      const clientPrivateFetchRes = await request(app)
        .get(`/api/notes/${privateNoteA._id}`)
        .set('Authorization', `Bearer ${tokenClientA}`);

      expect(clientPrivateFetchRes.status).toBe(404);
      expect(clientPrivateFetchRes.body.message).toMatch(/not found/i);
    });
  });
});
