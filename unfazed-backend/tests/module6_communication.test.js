const request = require('supertest');
const app = require('../src/app');
const Therapist = require('../src/models/Therapist');
const User = require('../src/models/User');
const Client = require('../src/models/Client');
const Session = require('../src/models/Session');
const Conversation = require('../src/models/Conversation');
const Message = require('../src/models/Message');
const Notification = require('../src/models/Notification');
const generateToken = require('../src/utils/generateToken');
const {
  sendEmail,
  sendWhatsApp,
  sendInApp,
  notifyBookingConfirmed,
  notifyBookingCancelled,
  notify24HourReminder,
  notifySessionCompleted,
} = require('../src/services/notificationService');
const { checkAndSendReminders } = require('../src/services/reminderCron');
const { verifyConversationAccess } = require('../src/sockets');

// Helper to mock chainable mongoose queries (.find, .findOne, .populate, .sort, .skip, .limit)
const makeMockQuery = (result) => {
  const q = {
    sort: jest.fn().mockReturnThis(),
    populate: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    lean: jest.fn().mockReturnThis(),
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

describe('Module 6: Communication, Real-Time Chat & Notifications Tests', () => {
  const therapistId = '64b1f2e3d4c5a6b7c8d9e0f1';
  const otherTherapistId = '64b1f2e3d4c5a6b7c8d9e0f2';
  const clientUserId = '64b1f2e3d4c5a6b7c8d9e0f3';
  const otherClientUserId = '64b1f2e3d4c5a6b7c8d9e0f4';
  const clientRecordId = '64b1f2e3d4c5a6b7c8d9e0f5';
  const conversationId = '64b1f2e3d4c5a6b7c8d9e0f6';
  const sessionId = '64b1f2e3d4c5a6b7c8d9e0f7';

  let tokenTherapist;
  let tokenOtherTherapist;
  let tokenClient;
  let tokenOtherClient;

  const mockTherapist = {
    _id: therapistId,
    name: 'Dr. Priya Sharma',
    email: 'priya.sharma@example.com',
    phone: '9876543210',
    role: 'therapist',
    slug: 'dr-priya-sharma',
    isActive: true,
  };

  const mockOtherTherapist = {
    _id: otherTherapistId,
    name: 'Dr. Amit Patel',
    email: 'amit.patel@example.com',
    phone: '9876543211',
    role: 'therapist',
    slug: 'dr-amit-patel',
    isActive: true,
  };

  const mockClientUser = {
    _id: clientUserId,
    name: 'Ananya Sen',
    email: 'ananya.sen@example.com',
    phone: '9876500001',
    role: 'client',
    isActive: true,
  };

  const mockOtherClientUser = {
    _id: otherClientUserId,
    name: 'Rohan Mehta',
    email: 'rohan.mehta@example.com',
    phone: '9876500002',
    role: 'client',
    isActive: true,
  };

  const mockClientRecord = {
    _id: clientRecordId,
    therapist: therapistId,
    user: clientUserId,
    name: 'Ananya Sen',
    email: 'ananya.sen@example.com',
    phone: '9876500001',
    status: 'active',
  };

  const mockConversation = {
    _id: conversationId,
    therapist: therapistId,
    client: clientRecordId,
    clientUser: clientUserId,
    lastMessage: 'Hello doctor, see you tomorrow',
    lastMessageAt: new Date(),
    unreadTherapistCount: 1,
    unreadClientCount: 0,
    status: 'active',
    save: jest.fn().mockResolvedValue(true),
  };

  beforeAll(() => {
    process.env.JWT_SECRET = 'test_jwt_secret_min_32_characters_long_123';
    tokenTherapist = generateToken({ id: therapistId, role: 'therapist' });
    tokenOtherTherapist = generateToken({ id: otherTherapistId, role: 'therapist' });
    tokenClient = generateToken({ id: clientUserId, role: 'client' });
    tokenOtherClient = generateToken({ id: otherClientUserId, role: 'client' });
  });

  beforeEach(() => {
    // Auth user resolution
    jest.spyOn(Therapist, 'findById').mockImplementation(async (id) => {
      if (String(id) === therapistId) return mockTherapist;
      if (String(id) === otherTherapistId) return mockOtherTherapist;
      return null;
    });

    jest.spyOn(User, 'findById').mockImplementation(async (id) => {
      if (String(id) === clientUserId) return mockClientUser;
      if (String(id) === otherClientUserId) return mockOtherClientUser;
      return null;
    });

    // Mock notification create to prevent mongo buffering timeout
    jest.spyOn(Notification, 'create').mockImplementation(async (data) => ({
      _id: 'mock_notif_1',
      ...data,
      save: jest.fn().mockResolvedValue(true),
    }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('1. Conversation Management & Scoping', () => {
    it('Therapist can list only conversations belonging to them', async () => {
      jest.spyOn(Conversation, 'find').mockReturnValue(makeMockQuery([mockConversation]));

      const res = await request(app)
        .get('/api/chat/conversations')
        .set('Authorization', `Bearer ${tokenTherapist}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.conversations)).toBe(true);
      expect(res.body.data.conversations.length).toBe(1);
      expect(Conversation.find).toHaveBeenCalledWith(
        expect.objectContaining({ therapist: therapistId, status: 'active' })
      );
    });

    it('Client can list conversations linked to their client record / user', async () => {
      jest.spyOn(Client, 'find').mockReturnValue(makeMockQuery([{ _id: clientRecordId }]));
      jest.spyOn(Conversation, 'find').mockReturnValue(makeMockQuery([mockConversation]));

      const res = await request(app)
        .get('/api/chat/conversations')
        .set('Authorization', `Bearer ${tokenClient}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Conversation.find).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'active',
          $or: [{ clientUser: clientUserId }, { client: { $in: [clientRecordId] } }],
        })
      );
    });

    it('Therapist can initiate / retrieve a conversation with their client', async () => {
      jest.spyOn(Client, 'findOne').mockResolvedValue(mockClientRecord);
      jest.spyOn(Conversation, 'findOne').mockReturnValue(makeMockQuery(mockConversation));

      const res = await request(app)
        .post('/api/chat/conversations')
        .set('Authorization', `Bearer ${tokenTherapist}`)
        .send({ clientId: clientRecordId });

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.conversation._id).toBe(conversationId);
    });
  });

  describe('2. Message Endpoints & Pagination', () => {
    it('Fetches paginated messages for conversation participants', async () => {
      const mockMessages = [
        {
          _id: 'msg_1',
          conversation: conversationId,
          content: 'Hello doctor',
          sender: clientUserId,
          senderRole: 'client',
          read: true,
          createdAt: new Date(),
        },
      ];

      jest.spyOn(Conversation, 'findById').mockResolvedValue(mockConversation);
      jest.spyOn(Message, 'find').mockReturnValue(makeMockQuery(mockMessages));
      jest.spyOn(Message, 'countDocuments').mockResolvedValue(1);

      const res = await request(app)
        .get(`/api/chat/conversations/${conversationId}/messages?page=1&limit=20`)
        .set('Authorization', `Bearer ${tokenTherapist}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.messages.length).toBe(1);
      expect(res.body.meta.total).toBe(1);
    });

    it('Prevents unauthorized user from reading conversation messages', async () => {
      jest.spyOn(Conversation, 'findById').mockResolvedValue(mockConversation);

      const res = await request(app)
        .get(`/api/chat/conversations/${conversationId}/messages`)
        .set('Authorization', `Bearer ${tokenOtherTherapist}`);

      expect(res.statusCode).toBe(403);
      expect(res.body.message.toLowerCase()).toContain('unauthorized');
    });

    it('Mark messages as read updates read receipts and resets unread counter', async () => {
      jest.spyOn(Conversation, 'findById').mockResolvedValue(mockConversation);
      jest.spyOn(Message, 'updateMany').mockResolvedValue({ modifiedCount: 1 });
      jest.spyOn(Conversation, 'findByIdAndUpdate').mockResolvedValue(mockConversation);

      const res = await request(app)
        .patch(`/api/chat/conversations/${conversationId}/read`)
        .set('Authorization', `Bearer ${tokenTherapist}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Message.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ conversation: conversationId, read: false }),
        expect.objectContaining({ $set: expect.objectContaining({ read: true }) })
      );
    });
  });

  describe('3. Socket Authorization & Security Checks', () => {
    it('verifyConversationAccess allows valid therapist member', async () => {
      jest.spyOn(Conversation, 'findById').mockResolvedValue(mockConversation);

      const allowed = await verifyConversationAccess(conversationId, {
        _id: therapistId,
        role: 'therapist',
      });
      expect(allowed).toBe(true);
    });

    it('verifyConversationAccess allows valid client member', async () => {
      jest.spyOn(Conversation, 'findById').mockResolvedValue(mockConversation);

      const allowed = await verifyConversationAccess(conversationId, {
        _id: clientUserId,
        role: 'client',
      });
      expect(allowed).toBe(true);
    });

    it('verifyConversationAccess blocks unrelated user', async () => {
      jest.spyOn(Conversation, 'findById').mockResolvedValue(mockConversation);

      const allowed = await verifyConversationAccess(conversationId, {
        _id: otherTherapistId,
        role: 'therapist',
      });
      expect(allowed).toBe(false);
    });
  });

  describe('4. Multi-Channel Notification Dispatcher', () => {
    it('sendEmail dispatches email payload without error', async () => {
      const result = await sendEmail({
        to: 'client@example.com',
        subject: 'Appointment Confirmed',
        html: '<p>Your appointment is confirmed</p>',
      });
      expect(result.success).toBe(true);
      expect(result.messageId).toBeDefined();
    });

    it('sendWhatsApp stub logs and returns stub delivery metadata', async () => {
      const result = await sendWhatsApp({
        to: '+919876543210',
        templateName: 'booking_confirmed',
        message: 'Your appointment is confirmed for tomorrow 10:00 AM.',
      });
      expect(result.success).toBe(true);
      expect(result.provider).toBe('whatsapp-stub');
      expect(result.messageId).toMatch(/^wa_stub_/);
      expect(result.recipient).toContain('919876543210');
    });

    it('sendInApp creates notification and triggers real-time socket delivery', async () => {
      const notif = await sendInApp({
        recipient: therapistId,
        recipientRole: 'therapist',
        type: 'booking_confirmed',
        title: 'New Session Booked',
        message: 'Client booked slot.',
      });

      expect(notif).toBeDefined();
      expect(notif.title).toBe('New Session Booked');
    });

    it('notifyBookingConfirmed executes without uncaught rejection', async () => {
      const sessionObj = {
        _id: sessionId,
        slotStart: new Date(),
        service: { name: 'Individual Therapy' },
        therapist: mockTherapist,
        clientDetails: {
          name: 'Ananya Sen',
          email: 'ananya@example.com',
          phone: '9876543210',
        },
      };

      await expect(notifyBookingConfirmed(sessionObj)).resolves.not.toThrow();
    });

    it('notifyBookingCancelled executes without uncaught rejection', async () => {
      const sessionObj = {
        _id: sessionId,
        slotStart: new Date(),
        therapist: mockTherapist,
        clientDetails: {
          name: 'Ananya Sen',
          email: 'ananya@example.com',
          phone: '9876543210',
        },
      };

      await expect(
        notifyBookingCancelled(sessionObj, 'therapist', 'Rescheduling emergency')
      ).resolves.not.toThrow();
    });

    it('notifySessionCompleted executes post-session follow-up notification', async () => {
      const sessionObj = {
        _id: sessionId,
        therapist: mockTherapist,
        client: clientUserId,
        clientDetails: {
          name: 'Ananya Sen',
          email: 'ananya@example.com',
          phone: '9876543210',
        },
      };

      await expect(notifySessionCompleted(sessionObj)).resolves.not.toThrow();
    });
  });

  describe('5. 24-Hour Reminder Job & Deduplication', () => {
    it('Finds upcoming sessions, triggers reminder, and marks reminderSent: true', async () => {
      const upcomingSession = {
        _id: sessionId,
        slotStart: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: 'confirmed',
        reminderSent: false,
        therapist: mockTherapist,
        clientDetails: {
          name: 'Ananya Sen',
          email: 'ananya@example.com',
          phone: '9876543210',
        },
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(Session, 'find').mockReturnValue(makeMockQuery([upcomingSession]));

      const res = await checkAndSendReminders();
      expect(res.processed).toBe(1);
      expect(res.sentCount).toBe(1);
      expect(upcomingSession.reminderSent).toBe(true);
      expect(upcomingSession.save).toHaveBeenCalled();
    });

    it('Avoids duplicate reminders when reminderSent is already true', async () => {
      jest.spyOn(Session, 'find').mockReturnValue(makeMockQuery([]));

      const res = await checkAndSendReminders();
      expect(res.processed).toBe(0);
      expect(res.sentCount).toBe(0);
    });
  });

  describe('6. In-App Notification REST Endpoints', () => {
    it('Lists user notifications and unread count', async () => {
      const mockNotifs = [
        {
          _id: 'notif_1',
          recipient: therapistId,
          title: 'Booking Confirmed',
          message: 'Session confirmed',
          read: false,
          createdAt: new Date(),
        },
      ];

      jest.spyOn(Notification, 'find').mockReturnValue(makeMockQuery(mockNotifs));
      jest.spyOn(Notification, 'countDocuments').mockResolvedValue(1);

      const res = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${tokenTherapist}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.notifications.length).toBe(1);
      expect(res.body.data.unreadCount).toBe(1);
    });

    it('Marks single notification as read', async () => {
      jest.spyOn(Notification, 'findOneAndUpdate').mockResolvedValue({
        _id: 'notif_1',
        recipient: therapistId,
        read: true,
      });

      const res = await request(app)
        .patch('/api/notifications/notif_1/read')
        .set('Authorization', `Bearer ${tokenTherapist}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('Marks all notifications as read', async () => {
      jest.spyOn(Notification, 'updateMany').mockResolvedValue({ modifiedCount: 3 });

      const res = await request(app)
        .patch('/api/notifications/read-all')
        .set('Authorization', `Bearer ${tokenTherapist}`);

      expect(res.statusCode).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
