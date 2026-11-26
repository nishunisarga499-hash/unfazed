const express = require('express');
const router = express.Router();
const {
  createClient,
  listClients,
  getClientById,
  updateClient,
  archiveClient,
  resendIntakeLink,
  getIntakeByToken,
  submitIntakeAndConsent,
} = require('../controllers/clientController');
const { protect, authorizeRoles } = require('../middleware/auth');
const { requireFeature } = require('../middleware/entitlement');

// ── Public / Tokenized Intake & Consent Routes ───────────────────────────────
// Accessed by clients via secure link after booking or via email invite
router.get('/intake/:token', getIntakeByToken);
router.post('/intake/:token', submitIntakeAndConsent);

// ── Therapist-Only CRM Management Routes ─────────────────────────────────────
// Protected by JWT and scoped strictly to the authenticated therapist
router.use(protect);
router.use(authorizeRoles('therapist'));

router.get('/', listClients);
router.post('/', requireFeature('clients:create'), createClient);
router.get('/:id', getClientById);
router.put('/:id', updateClient);
router.patch('/:id/archive', archiveClient);
router.post('/:id/resend-intake', resendIntakeLink);

module.exports = router;
