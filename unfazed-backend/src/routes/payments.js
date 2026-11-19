const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Therapist = require('../models/Therapist');
const User = require('../models/User');
const { protect, authorizeRoles } = require('../middleware/auth');
const {
  createPaymentOrder,
  verifyPayment,
  redeemPackageSession,
  downloadInvoice,
  handleWebhook,
  getPaymentHistory,
  getPackages,
  createPackage,
  getClientPackages,
} = require('../controllers/paymentController');

// Optional authentication middleware for public/therapist dual endpoints
const optionalAuth = async (req, res, next) => {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.split(' ')[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'dev_secret_jwt_key_unfazed_12345');
      let user = await Therapist.findById(decoded.id);
      if (!user) user = await User.findById(decoded.id);
      if (user && user.isActive) {
        req.user = user;
      }
    } catch {
      // Continue without authenticated user
    }
  }
  next();
};

// ── Public & Client Payment Endpoints ─────────────────────────────────────────
router.post('/create-order', createPaymentOrder);
router.post('/verify', verifyPayment);
router.post('/redeem-package', redeemPackageSession);
router.get('/invoices/:paymentId/download', downloadInvoice);
router.post('/webhook', handleWebhook);

// ── Package Endpoints ─────────────────────────────────────────────────────────
// GET /api/payments/packages supports ?slug=dr-sharma for public clients or Bearer token for logged-in therapists
router.get('/packages', optionalAuth, getPackages);
router.post('/packages', protect, authorizeRoles('therapist'), createPackage);
router.get('/packages/client/:clientId', protect, authorizeRoles('therapist'), getClientPackages);

// ── Therapist Payment History & Revenue Analytics ─────────────────────────────
router.get('/history', protect, authorizeRoles('therapist'), getPaymentHistory);

module.exports = router;
