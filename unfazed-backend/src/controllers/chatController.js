const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const Client = require('../models/Client');
const Therapist = require('../models/Therapist');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { verifyConversationAccess, getIO } = require('../sockets');

/**
 * Helper to resolve all Client CRM IDs belonging to a client user.
 */
const getClientRecordIdsForUser = async (user) => {
  if (!user) return [];
  const clientRecords = await Client.find({
    $or: [{ user: user._id }, { email: user.email?.toLowerCase() }],
  }).select('_id');
  return clientRecords.map((c) => c._id);
};

/**
 * GET /api/chat/conversations
 * Lists conversations for the authenticated user.
 */
const getConversations = asyncHandler(async (req, res) => {
  const { role, _id } = req.user;
  const filter = { status: 'active' };

  if (role === 'therapist') {
    filter.therapist = _id;
  } else if (role === 'client') {
    const clientRecordIds = await getClientRecordIdsForUser(req.user);
    filter.$or = [
      { clientUser: _id },
      { client: { $in: clientRecordIds } },
    ];
  } else {
    return sendError(res, { statusCode: 403, message: 'Unauthorized role' });
  }

  const conversations = await Conversation.find(filter)
    .sort({ lastMessageAt: -1 })
    .populate('therapist', 'name email slug city avatar')
    .populate('client', 'name email phone status')
    .populate('clientUser', 'name email avatar');

  return sendSuccess(res, {
    message: 'Conversations retrieved successfully',
    data: { conversations },
  });
});

/**
 * POST /api/chat/conversations
 * Gets an existing conversation or creates a new one between therapist and client.
 */
const getOrCreateConversation = asyncHandler(async (req, res) => {
  const { role, _id } = req.user;
  const { clientId, therapistId } = req.body;

  let therapistRef;
  let clientRecord;
  let clientUserRef = null;

  if (role === 'therapist') {
    if (!clientId) {
      return sendError(res, { statusCode: 422, message: 'clientId is required' });
    }
    therapistRef = _id;
    clientRecord = await Client.findOne({ _id: clientId, therapist: _id });
    if (!clientRecord) {
      return sendError(res, { statusCode: 404, message: 'Client record not found in your practice' });
    }
    clientUserRef = clientRecord.user || null;
  } else if (role === 'client') {
    if (!therapistId) {
      return sendError(res, { statusCode: 422, message: 'therapistId is required' });
    }
    const therapist = await Therapist.findById(therapistId);
    if (!therapist || !therapist.isActive) {
      return sendError(res, { statusCode: 404, message: 'Therapist not found' });
    }
    therapistRef = therapist._id;
    clientUserRef = _id;

    // Look for client record under this therapist
    clientRecord = await Client.findOne({
      therapist: therapist._id,
      $or: [{ user: _id }, { email: req.user.email?.toLowerCase() }],
    });

    if (!clientRecord) {
      // Create client CRM record if none exists yet
      clientRecord = await Client.create({
        therapist: therapist._id,
        user: _id,
        name: req.user.name,
        email: req.user.email?.toLowerCase(),
        phone: req.user.phone || 'N/A',
        status: 'active',
      });
    }
  }

  // Atomically find or create conversation
  let conversation = await Conversation.findOne({
    therapist: therapistRef,
    client: clientRecord._id,
  })
    .populate('therapist', 'name email slug city avatar')
    .populate('client', 'name email phone')
    .populate('clientUser', 'name email avatar');

  if (!conversation) {
    const created = await Conversation.create({
      therapist: therapistRef,
      client: clientRecord._id,
      clientUser: clientUserRef,
      lastMessage: '',
      lastMessageAt: new Date(),
    });

    conversation = await Conversation.findById(created._id)
      .populate('therapist', 'name email slug city avatar')
      .populate('client', 'name email phone')
      .populate('clientUser', 'name email avatar');
  }

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Conversation initialized',
    data: { conversation },
  });
});

/**
 * GET /api/chat/conversations/:id/messages
 * Retrieves paginated messages for a conversation with authorization check.
 */
const getMessages = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { page = 1, limit = 50 } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip = (pageNum - 1) * limitNum;

  const hasAccess = await verifyConversationAccess(id, req.user);
  if (!hasAccess) {
    return sendError(res, {
      statusCode: 403,
      message: 'Unauthorized: You are not a participant in this conversation.',
    });
  }

  const [messages, total] = await Promise.all([
    Message.find({ conversation: id })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limitNum)
      .populate('sender', 'name email avatar role'),
    Message.countDocuments({ conversation: id }),
  ]);

  return sendSuccess(res, {
    message: 'Messages retrieved',
    data: { messages },
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

/**
 * POST /api/chat/conversations/:id/messages
 * REST fallback to post a message.
 */
const sendMessageRest = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { content, attachments } = req.body;

  if (!content || !content.trim()) {
    return sendError(res, { statusCode: 422, message: 'Message content is required' });
  }

  const hasAccess = await verifyConversationAccess(id, req.user);
  if (!hasAccess) {
    return sendError(res, {
      statusCode: 403,
      message: 'Unauthorized: You cannot post to this conversation.',
    });
  }

  const conversation = await Conversation.findById(id);
  const user = req.user;

  const message = await Message.create({
    conversation: conversation._id,
    sender: user._id,
    senderModel: user.role === 'therapist' ? 'Therapist' : 'User',
    senderRole: user.role,
    content: content.trim(),
    attachments: attachments || [],
    read: false,
  });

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

  const populatedMsg = await Message.findById(message._id).populate('sender', 'name email avatar role');

  // Broadcast via socket if available
  try {
    const io = getIO();
    if (io) {
      io.to(`conversation:${id}`).emit('new_message', {
        conversationId: id,
        message: populatedMsg,
      });
    }
  } catch {
    // Socket not initialized
  }

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Message sent',
    data: { message: populatedMsg },
  });
});

/**
 * PATCH /api/chat/conversations/:id/read
 * Marks messages in a conversation as read.
 */
const markMessagesRead = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const user = req.user;

  const hasAccess = await verifyConversationAccess(id, user);
  if (!hasAccess) {
    return sendError(res, { statusCode: 403, message: 'Unauthorized' });
  }

  await Message.updateMany(
    {
      conversation: id,
      sender: { $ne: user._id },
      read: false,
    },
    {
      $set: { read: true, readAt: new Date() },
    }
  );

  const conversation = await Conversation.findById(id);
  if (conversation) {
    if (user.role === 'therapist') {
      conversation.unreadCountTherapist = 0;
    } else {
      conversation.unreadCountClient = 0;
    }
    await conversation.save();
  }

  try {
    const io = getIO();
    if (io) {
      io.to(`conversation:${id}`).emit('messages_read', {
        conversationId: id,
        readerId: user._id,
        readAt: new Date(),
      });
    }
  } catch {
    // Ignore
  }

  return sendSuccess(res, {
    message: 'Messages marked as read',
    data: { conversationId: id },
  });
});

module.exports = {
  getConversations,
  getOrCreateConversation,
  getMessages,
  sendMessageRest,
  markMessagesRead,
};
