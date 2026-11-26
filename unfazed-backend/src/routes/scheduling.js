const { Router } = require('express');
const {
  getAvailability,
  updateAvailability,
  addBlockedDate,
  removeBlockedDate,
  getPublicSlots,
  bookSlot,
  listSessions,
  getSessionById,
  rescheduleSession,
  cancelSession,
  completeSession,
  joinWaitlist,
  getWaitlist,
} = require('../controllers/schedulingController');
const { protect, authorizeRoles } = require('../middleware/auth');

const router = Router();

// ── Public Routes (Client Slot Picker & Booking) ───────────────────────────
router.get('/public/:slug/slots', getPublicSlots);
router.post('/book', bookSlot);
router.post('/waitlist', joinWaitlist);
router.get('/sessions/:id', getSessionById); // Can be viewed with confirmation token or link
router.patch('/sessions/:id/cancel', cancelSession);

// ── Therapist-Only Protected Routes ────────────────────────────────────────
router.use(protect, authorizeRoles('therapist'));

router.get('/availability', getAvailability);
router.put('/availability', updateAvailability);
router.post('/blocked-dates', addBlockedDate);
router.delete('/blocked-dates/:id', removeBlockedDate);

router.get('/sessions', listSessions);
router.patch('/sessions/:id/reschedule', rescheduleSession);
router.patch('/sessions/:id/complete', completeSession);
router.get('/waitlist', getWaitlist);

module.exports = router;
