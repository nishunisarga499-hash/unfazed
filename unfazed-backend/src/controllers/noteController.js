const SessionNote = require('../models/SessionNote');
const Client = require('../models/Client');
const Session = require('../models/Session');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess, sendError } = require('../utils/apiResponse');
const { TEMPLATES, canAccessTemplate } = require('../utils/noteTemplates');
const { canAccess } = require('../services/entitlementService');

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
 * POST /api/notes
 * Therapist creates a new clinical session note.
 * Gated to therapist role only.
 */
const createNote = asyncHandler(async (req, res) => {
  if (req.user.role !== 'therapist') {
    return sendError(res, {
      statusCode: 403,
      message: 'Only therapists can create clinical notes',
    });
  }

  const {
    clientId,
    client: clientParam,
    sessionId,
    session: sessionParam,
    title,
    visibility = 'private',
    templateType = 'blank',
    content,
    htmlContent = '',
    summary = '',
    tags = [],
    isLocked = false,
  } = req.body;

  const targetClientId = clientId || clientParam;
  const targetSessionId = sessionId || sessionParam || null;

  if (!targetClientId) {
    return sendError(res, {
      statusCode: 422,
      message: 'Client ID is required to create a session note',
    });
  }

  // Verify client exists and belongs strictly to the authenticated therapist
  const client = await Client.findOne({
    _id: targetClientId,
    therapist: req.user._id,
  });

  if (!client) {
    return sendError(res, {
      statusCode: 404,
      message: 'Client record not found or does not belong to your practice',
    });
  }

  // If session ID is provided, verify session exists and belongs to therapist and client
  let session = null;
  if (targetSessionId) {
    session = await Session.findOne({
      _id: targetSessionId,
      therapist: req.user._id,
    });

    if (!session) {
      return sendError(res, {
        statusCode: 404,
        message: 'Session not found or does not belong to your practice',
      });
    }
  }

  // Centralized entitlement check (Module 7)
  const templateDecision = await canAccess(req.user._id, 'notes:template', { templateType });
  if (!templateDecision.allowed) {
    return sendError(res, {
      statusCode: 403,
      message: templateDecision.reason,
      data: {
        upgradeRequired: true,
        upgradeSuggestion: templateDecision.upgradeSuggestion,
      },
    });
  }

  const note = await SessionNote.create({
    therapist: req.user._id,
    client: client._id,
    session: session ? session._id : null,
    title: (title || 'Session Note').trim(),
    visibility: visibility === 'shared' ? 'shared' : 'private',
    templateType,
    content: content || (TEMPLATES[templateType] ? TEMPLATES[templateType].initialDoc : {}),
    htmlContent: htmlContent || (TEMPLATES[templateType] ? TEMPLATES[templateType].initialHtml : ''),
    summary: summary ? summary.trim() : '',
    tags: Array.isArray(tags) ? tags : [],
    isLocked: Boolean(isLocked),
    lockedAt: isLocked ? new Date() : null,
    version: 1,
    history: [],
  });

  const populatedNote = await SessionNote.findById(note._id)
    .populate('client', 'name email phone')
    .populate('session', 'slotStart slotEnd service status');

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Clinical note created successfully',
    data: { note: populatedNote },
  });
});

/**
 * GET /api/notes
 * Lists clinical notes.
 * - If therapist: returns own notes with optional client, session, and visibility filters.
 * - If client: query-level filtering strictly forces visibility: 'shared' and scopes to client user.
 *   Private notes are NEVER returned.
 */
const listNotes = asyncHandler(async (req, res) => {
  const { role } = req.user;
  const {
    clientId,
    sessionId,
    visibility,
    templateType,
    search,
    page = 1,
    limit = 20,
  } = req.query;

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
  const skip = (pageNum - 1) * limitNum;

  const filter = {};

  if (role === 'therapist') {
    // Therapist sees only notes from their own practice
    filter.therapist = req.user._id;

    if (clientId) filter.client = clientId;
    if (sessionId) filter.session = sessionId;
    if (visibility && ['private', 'shared'].includes(visibility)) {
      filter.visibility = visibility;
    }
    if (templateType) filter.templateType = templateType;
  } else if (role === 'client') {
    // CRITICAL SECURITY ENFORCEMENT:
    // Clients can ONLY retrieve shared notes for their own client records.
    // Private notes are strictly excluded at query level.
    const clientRecordIds = await getClientRecordIdsForUser(req.user);

    if (!clientRecordIds || clientRecordIds.length === 0) {
      return sendSuccess(res, {
        message: 'No shared notes found',
        data: { notes: [] },
        meta: { total: 0, page: pageNum, limit: limitNum, totalPages: 0 },
      });
    }

    filter.client = { $in: clientRecordIds };
    filter.visibility = 'shared'; // HARD MANDATORY OVERRIDE

    if (sessionId) filter.session = sessionId;
  } else {
    return sendError(res, { statusCode: 403, message: 'Unauthorized role' });
  }

  // Keyword search in title, summary, or tags
  if (search && search.trim()) {
    const searchRegex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { title: searchRegex },
      { summary: searchRegex },
      { tags: searchRegex },
    ];
  }

  const [notes, total] = await Promise.all([
    SessionNote.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .populate('therapist', 'name email slug city avatar')
      .populate('client', 'name email phone')
      .populate('session', 'slotStart slotEnd service status'),
    SessionNote.countDocuments(filter),
  ]);

  return sendSuccess(res, {
    message: 'Notes retrieved successfully',
    data: { notes },
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

/**
 * GET /api/notes/:id
 * Fetches a single note by ID.
 * - If therapist: verifies therapist owns the note.
 * - If client: enforces visibility: 'shared' and client ownership. If note is private or not found,
 *   returns 404 Not Found to prevent any enumeration or information leakage.
 */
const getNoteById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { role } = req.user;

  if (role === 'therapist') {
    const note = await SessionNote.findOne({
      _id: id,
      therapist: req.user._id,
    })
      .populate('therapist', 'name email slug city avatar')
      .populate('client', 'name email phone status')
      .populate('session', 'slotStart slotEnd service status');

    if (!note) {
      return sendError(res, { statusCode: 404, message: 'Clinical note not found' });
    }

    return sendSuccess(res, {
      message: 'Clinical note retrieved',
      data: { note },
    });
  }

  if (role === 'client') {
    // CRITICAL SECURITY ENFORCEMENT:
    // Query directly with visibility: 'shared'
    const note = await SessionNote.findOne({
      _id: id,
      visibility: 'shared',
    })
      .populate('therapist', 'name email slug city avatar')
      .populate('client', 'name email phone')
      .populate('session', 'slotStart slotEnd service status');

    if (!note) {
      // Return 404 for non-existent OR private notes alike
      return sendError(res, { statusCode: 404, message: 'Clinical note not found' });
    }

    // Verify ownership: client record must match this client user
    const clientRecordIds = await getClientRecordIdsForUser(req.user);
    const hasAccess = clientRecordIds.some(
      (cid) => cid.toString() === note.client._id.toString()
    );

    if (!hasAccess) {
      return sendError(res, { statusCode: 404, message: 'Clinical note not found' });
    }

    return sendSuccess(res, {
      message: 'Shared clinical note retrieved',
      data: { note },
    });
  }

  return sendError(res, { statusCode: 403, message: 'Unauthorized role' });
});

/**
 * PUT /api/notes/:id
 * Updates an existing clinical note.
 * Therapist only with strict ownership check.
 */
const updateNote = asyncHandler(async (req, res) => {
  if (req.user.role !== 'therapist') {
    return sendError(res, {
      statusCode: 403,
      message: 'Only therapists can update clinical notes',
    });
  }

  const { id } = req.params;
  const {
    title,
    content,
    htmlContent,
    visibility,
    summary,
    tags,
    templateType,
    sessionId,
    isLocked,
  } = req.body;

  const note = await SessionNote.findOne({
    _id: id,
    therapist: req.user._id,
  });

  if (!note) {
    return sendError(res, { statusCode: 404, message: 'Clinical note not found' });
  }

  if (note.isLocked && isLocked !== false) {
    return sendError(res, {
      statusCode: 400,
      message: 'This note is locked and finalized. Unlock it first to make changes.',
    });
  }

  // Preserve history of previous content
  if (content !== undefined && JSON.stringify(note.content) !== JSON.stringify(content)) {
    note.history.push({
      version: note.version,
      content: note.content,
      htmlContent: note.htmlContent,
      editedAt: new Date(),
      editedBy: req.user._id,
    });
    note.version += 1;
  }

  if (title !== undefined) note.title = title.trim();
  if (content !== undefined) note.content = content;
  if (htmlContent !== undefined) note.htmlContent = htmlContent;
  if (visibility !== undefined && ['private', 'shared'].includes(visibility)) {
    note.visibility = visibility;
  }
  if (summary !== undefined) note.summary = summary.trim();
  if (tags !== undefined) note.tags = Array.isArray(tags) ? tags : note.tags;
  if (templateType !== undefined && ['blank', 'soap', 'dap'].includes(templateType)) {
    note.templateType = templateType;
  }
  if (sessionId !== undefined) {
    note.session = sessionId || null;
  }
  if (isLocked !== undefined) {
    note.isLocked = Boolean(isLocked);
    note.lockedAt = isLocked ? new Date() : null;
  }

  await note.save();

  const updatedNote = await SessionNote.findById(note._id)
    .populate('client', 'name email phone')
    .populate('session', 'slotStart slotEnd service status');

  return sendSuccess(res, {
    message: 'Clinical note updated successfully',
    data: { note: updatedNote },
  });
});

/**
 * DELETE /api/notes/:id
 * Deletes a clinical note.
 * Therapist only with strict ownership check.
 */
const deleteNote = asyncHandler(async (req, res) => {
  if (req.user.role !== 'therapist') {
    return sendError(res, {
      statusCode: 403,
      message: 'Only therapists can delete clinical notes',
    });
  }

  const { id } = req.params;

  const note = await SessionNote.findOne({
    _id: id,
    therapist: req.user._id,
  });

  if (!note) {
    return sendError(res, { statusCode: 404, message: 'Clinical note not found' });
  }

  if (note.isLocked) {
    return sendError(res, {
      statusCode: 400,
      message: 'Locked notes cannot be deleted. Unlock first.',
    });
  }

  await SessionNote.deleteOne({ _id: note._id });

  return sendSuccess(res, {
    message: 'Clinical note deleted successfully',
    data: { id: note._id },
  });
});

/**
 * PATCH /api/notes/:id/lock
 * Toggles locked status of a note to prevent accidental modification.
 */
const toggleLockNote = asyncHandler(async (req, res) => {
  if (req.user.role !== 'therapist') {
    return sendError(res, {
      statusCode: 403,
      message: 'Only therapists can lock or unlock clinical notes',
    });
  }

  const { id } = req.params;
  const { lock } = req.body;

  const note = await SessionNote.findOne({
    _id: id,
    therapist: req.user._id,
  });

  if (!note) {
    return sendError(res, { statusCode: 404, message: 'Clinical note not found' });
  }

  const nextState = lock !== undefined ? Boolean(lock) : !note.isLocked;
  note.isLocked = nextState;
  note.lockedAt = nextState ? new Date() : null;
  await note.save();

  return sendSuccess(res, {
    message: `Note ${nextState ? 'locked' : 'unlocked'} successfully`,
    data: { note },
  });
});

/**
 * GET /api/notes/templates
 * Retrieves available clinical documentation templates with tier metadata.
 */
const getTemplates = asyncHandler(async (req, res) => {
  const userTier = req.user.subscriptionTier || 'free';

  const templateList = await Promise.all(
    Object.values(TEMPLATES).map(async (tmpl) => {
      const decision = await canAccess(req.user._id, 'notes:template', { templateType: tmpl.id });
      return {
        ...tmpl,
        isAccessible: decision.allowed,
        upgradeSuggestion: decision.upgradeSuggestion || null,
      };
    })
  );

  return sendSuccess(res, {
    message: 'Templates retrieved successfully',
    data: {
      userTier,
      templates: templateList,
    },
  });
});

/**
 * GET /api/notes/session/:sessionId
 * Retrieves notes linked to a specific session.
 * - If therapist: returns all notes for this session belonging to the therapist.
 * - If client: returns only shared notes for this session belonging to the client user.
 */
const getNotesBySession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;
  const { role } = req.user;

  if (role === 'therapist') {
    const notes = await SessionNote.find({
      session: sessionId,
      therapist: req.user._id,
    })
      .sort({ createdAt: -1 })
      .populate('client', 'name email phone');

    return sendSuccess(res, {
      message: 'Session notes retrieved',
      data: { notes },
    });
  }

  if (role === 'client') {
    const clientRecordIds = await getClientRecordIdsForUser(req.user);
    const notes = await SessionNote.find({
      session: sessionId,
      client: { $in: clientRecordIds },
      visibility: 'shared', // MANDATORY
    })
      .sort({ createdAt: -1 })
      .populate('therapist', 'name email slug city avatar');

    return sendSuccess(res, {
      message: 'Shared session notes retrieved',
      data: { notes },
    });
  }

  return sendError(res, { statusCode: 403, message: 'Unauthorized role' });
});

/**
 * GET /api/notes/client/:clientId
 * Retrieves notes for a specific client record.
 * - If therapist: returns all notes for this client belonging to therapist.
 * - If client: verifies clientId belongs to user, returns only shared notes.
 */
const getNotesByClient = asyncHandler(async (req, res) => {
  const { clientId } = req.params;
  const { role } = req.user;

  if (role === 'therapist') {
    const notes = await SessionNote.find({
      client: clientId,
      therapist: req.user._id,
    })
      .sort({ createdAt: -1 })
      .populate('session', 'slotStart slotEnd service status');

    return sendSuccess(res, {
      message: 'Client notes retrieved',
      data: { notes },
    });
  }

  if (role === 'client') {
    const clientRecordIds = await getClientRecordIdsForUser(req.user);
    const hasAccess = clientRecordIds.some((cid) => cid.toString() === clientId);

    if (!hasAccess) {
      return sendError(res, { statusCode: 404, message: 'Client notes not found' });
    }

    const notes = await SessionNote.find({
      client: clientId,
      visibility: 'shared', // MANDATORY
    })
      .sort({ createdAt: -1 })
      .populate('therapist', 'name email slug city avatar')
      .populate('session', 'slotStart slotEnd service status');

    return sendSuccess(res, {
      message: 'Shared client notes retrieved',
      data: { notes },
    });
  }

  return sendError(res, { statusCode: 403, message: 'Unauthorized role' });
});

module.exports = {
  createNote,
  listNotes,
  getNoteById,
  updateNote,
  deleteNote,
  toggleLockNote,
  getTemplates,
  getNotesBySession,
  getNotesByClient,
};
