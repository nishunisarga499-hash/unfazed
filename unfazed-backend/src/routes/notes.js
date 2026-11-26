const express = require('express');
const router = express.Router();
const {
  createNote,
  listNotes,
  getNoteById,
  updateNote,
  deleteNote,
  toggleLockNote,
  getTemplates,
  getNotesBySession,
  getNotesByClient,
} = require('../controllers/noteController');
const { protect } = require('../middleware/auth');
const {
  requireTherapistForNotes,
  sanitizeClientNoteQuery,
} = require('../middleware/noteAccess');

// All note endpoints require authentication
router.use(protect);

// ── Template Discovery (Module 7 Tier Ready) ─────────────────────────────────
router.get('/templates', getTemplates);

// ── Session & Client Sub-resource Lookups ────────────────────────────────────
router.get('/session/:sessionId', sanitizeClientNoteQuery, getNotesBySession);
router.get('/client/:clientId', sanitizeClientNoteQuery, getNotesByClient);

// ── Core Note CRUD ───────────────────────────────────────────────────────────
router.get('/', sanitizeClientNoteQuery, listNotes);
router.post('/', requireTherapistForNotes, createNote);

router.get('/:id', getNoteById);
router.put('/:id', requireTherapistForNotes, updateNote);
router.patch('/:id', requireTherapistForNotes, updateNote);
router.delete('/:id', requireTherapistForNotes, deleteNote);

// ── Locking / Finalization ───────────────────────────────────────────────────
router.patch('/:id/lock', requireTherapistForNotes, toggleLockNote);

module.exports = router;
