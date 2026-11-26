/**
 * sockets/index.js – Socket.io Server with JWT Authentication
 * 
 * Features:
 * 1. JWT Handshake Authentication.
 * 2. Personal Room: `user:${userId}` for instant in-app alerts.
 * 3. Conversation Rooms with Strict Membership Authorization:
 *    Users can only join conversation rooms where they are the therapist or client.
 * 4. Real-time messaging, typing indicators, and read receipts.
 */

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Therapist = require('../models/Therapist');
const User = require('../models/User');
const Client = require('../models/Client');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

let io;

/**
 * Validates whether the authenticated socket user belongs to the conversation.
 */
const verifyConversationAccess = async (conversationId, user) => {
  if (!conversationId || !user) return false;

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) return false;

  const therapistId = conversation.therapist?._id
    ? conversation.therapist._id.toString()
    : conversation.therapist?.toString();
  const userId = (user._id || user.id)?.toString();

  if (user.role === 'therapist') {
    return therapistId === userId;
  }

  if (user.role === 'client') {
    const clientUserId = conversation.clientUser?._id
      ? conversation.clientUser._id.toString()
      : conversation.clientUser?.toString();

    if (clientUserId && clientUserId === userId) {
      return true;
    }
    // Check client CRM record matching user
    const clientRecordId = conversation.client?._id || conversation.client;
    if (clientRecordId) {
      const clientRecord = await Client.findById(clientRecordId);
      if (clientRecord) {
        const recordUserId = clientRecord.user?._id
          ? clientRecord.user._id.toString()
          : clientRecord.user?.toString();

        return (
          (recordUserId && recordUserId === userId) ||
          (clientRecord.email && clientRecord.email.toLowerCase() === user.email?.toLowerCase())
        );
      }
    }
  }

  return false;
};

const initSocket = (httpServer) => {
  const allowedOrigins = (
    process.env.CORS_ORIGINS ||
    'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174,http://localhost:3000'
  ).split(',');

  io = new Server(httpServer, {
    cors: {
      origin: (origin, cb) => {
        if (
          !origin ||
          allowedOrigins.includes(origin) ||
          (process.env.NODE_ENV !== 'production' &&
            /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
        ) {
          return cb(null, true);
        }
        cb(new Error(`Socket CORS: origin ${origin} not allowed`));
      },
      credentials: true,
    },
  });

  // ── JWT Handshake Authentication Middleware ────────────────────────────────
  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication required: No token provided'));
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'dev_secret_jwt_key_unfazed_12345'
      );

      let user = await Therapist.findById(decoded.id);
      if (!user) {
        user = await User.findById(decoded.id);
      }

      if (!user || !user.isActive) {
        return next(new Error('User not found or account deactivated'));
      }

      socket.user = user;
      next();
    } catch (err) {
      next(new Error(`Socket authentication failed: ${err.message}`));
    }
  });

  // ── Event Handlers ─────────────────────────────────────────────────────────
  io.on('connection', (socket) => {
    const user = socket.user;
    const userId = user._id.toString();

    // Auto-join personal notification room
    socket.join(`user:${userId}`);
    console.log(`🔌 [SOCKET] ${user.name} (${user.role}) connected [${socket.id}]`);

    // 1. Join Conversation Room (with Authorization Check)
    socket.on('join_conversation', async ({ conversationId }, callback) => {
      try {
        const hasAccess = await verifyConversationAccess(conversationId, user);
        if (!hasAccess) {
          const errPayload = { error: 'Unauthorized: You are not a participant in this conversation.' };
          socket.emit('error', errPayload);
          if (callback) callback(errPayload);
          return;
        }

        socket.join(`conversation:${conversationId}`);
        if (callback) callback({ success: true, conversationId });
      } catch (err) {
        socket.emit('error', { error: err.message });
      }
    });

    // 2. Leave Conversation Room
    socket.on('leave_conversation', ({ conversationId }) => {
      socket.leave(`conversation:${conversationId}`);
    });

    // 3. Send Message
    socket.on('send_message', async ({ conversationId, content, attachments = [] }, callback) => {
      try {
        if (!content || !content.trim()) {
          const err = { error: 'Message content cannot be empty' };
          socket.emit('error', err);
          if (callback) callback(err);
          return;
        }

        const hasAccess = await verifyConversationAccess(conversationId, user);
        if (!hasAccess) {
          const err = { error: 'Unauthorized: You cannot post to this conversation.' };
          socket.emit('error', err);
          if (callback) callback(err);
          return;
        }

        const conversation = await Conversation.findById(conversationId);

        const message = await Message.create({
          conversation: conversation._id,
          sender: user._id,
          senderModel: user.role === 'therapist' ? 'Therapist' : 'User',
          senderRole: user.role,
          content: content.trim(),
          attachments: attachments || [],
          read: false,
        });

        // Update conversation metadata & unread counters
        conversation.lastMessage = content.trim();
        conversation.lastMessageAt = new Date();
        conversation.lastSender = user._id;
        conversation.lastSenderRole = user.role;

        if (user.role === 'therapist') {
          conversation.unreadCountClient = (conversation.unreadCountClient || 0) + 1;
        } else {
          conversation.unreadCountTherapist = (conversation.unreadCountTherapist || 0) + 1;
        }
        await conversation.save();

        const populatedMsg = await Message.findById(message._id);

        // Broadcast to everyone in conversation room
        io.to(`conversation:${conversationId}`).emit('new_message', {
          conversationId,
          message: populatedMsg,
        });

        // Also notify the recipient's personal room for badge updates
        const recipientId =
          user.role === 'therapist'
            ? conversation.clientUser?.toString()
            : conversation.therapist?.toString();

        if (recipientId) {
          io.to(`user:${recipientId}`).emit('conversation_updated', {
            conversationId,
            lastMessage: content.trim(),
            lastMessageAt: conversation.lastMessageAt,
            senderName: user.name,
          });
        }

        if (callback) callback({ success: true, message: populatedMsg });
      } catch (err) {
        socket.emit('error', { error: err.message });
        if (callback) callback({ error: err.message });
      }
    });

    // 4. Typing Indicators
    socket.on('typing_start', async ({ conversationId }) => {
      const hasAccess = await verifyConversationAccess(conversationId, user);
      if (hasAccess) {
        socket.to(`conversation:${conversationId}`).emit('user_typing', {
          conversationId,
          userId: user._id,
          userName: user.name,
        });
      }
    });

    socket.on('typing_stop', async ({ conversationId }) => {
      socket.to(`conversation:${conversationId}`).emit('user_stop_typing', {
        conversationId,
        userId: user._id,
      });
    });

    // 5. Read Receipts
    socket.on('mark_read', async ({ conversationId }) => {
      try {
        const hasAccess = await verifyConversationAccess(conversationId, user);
        if (!hasAccess) return;

        // Mark all messages sent by the other party as read
        const updateResult = await Message.updateMany(
          {
            conversation: conversationId,
            sender: { $ne: user._id },
            read: false,
          },
          {
            $set: { read: true, readAt: new Date() },
          }
        );

        // Reset unread count for current user
        const conversation = await Conversation.findById(conversationId);
        if (conversation) {
          if (user.role === 'therapist') {
            conversation.unreadCountTherapist = 0;
          } else {
            conversation.unreadCountClient = 0;
          }
          await conversation.save();
        }

        if (updateResult.modifiedCount > 0) {
          io.to(`conversation:${conversationId}`).emit('messages_read', {
            conversationId,
            readerId: user._id,
            readAt: new Date(),
          });
        }
      } catch (err) {
        console.error('Error marking messages read:', err.message);
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔌 [SOCKET] ${user.name} disconnected [${socket.id}]`);
    });
  });

  return io;
};

const getIO = () => {
  return io || null;
};

module.exports = { initSocket, getIO, verifyConversationAccess };
