/**
 * noteAccess.js – Access Control Middleware for Clinical Notes
 * 
 * Enforces zero-leakage security boundaries:
 * 1. Only therapists can create, update, delete, or lock clinical documentation.
 * 2. Clients can ONLY perform GET (read) actions.
 * 3. Any client request automatically has query filters injected for `visibility: "shared"`.
 * 4. Private notes are strictly forbidden from being queried or disclosed to client tokens.
 */

const { sendError } = require('../utils/apiResponse');

/**
 * Ensures only therapists can mutate notes (create, edit, delete, lock).
 */
const requireTherapistForNotes = (req, res, next) => {
  if (!req.user || req.user.role !== 'therapist') {
    return sendError(res, {
      statusCode: 403,
      message: 'Access forbidden: Clinical notes can only be managed by licensed therapists.',
    });
  }
  next();
};

/**
 * Enforces query-level sanitization for clients on list/search routes.
 * Even if a client maliciously sends `?visibility=private`, this middleware
 * sanitizes it to `visibility=shared`.
 */
const sanitizeClientNoteQuery = (req, _res, next) => {
  if (req.user && req.user.role === 'client') {
    req.query.visibility = 'shared';
  }
  next();
};

module.exports = {
  requireTherapistForNotes,
  sanitizeClientNoteQuery,
};
