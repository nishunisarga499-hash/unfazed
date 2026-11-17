/**
 * auth.js – Authentication routes.
 * POST /api/auth/register
 * POST /api/auth/login
 * GET  /api/auth/me          (protected)
 * PATCH /api/auth/change-password  (protected)
 */
const { Router } = require('express');
const { body } = require('express-validator');
const { register, login, getMe, changePassword } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = Router();

// Register
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
    body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
    body('password')
      .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
      .matches(/(?=.*[A-Z])(?=.*[0-9])/).withMessage('Password must contain uppercase and a number'),
    body('role').isIn(['therapist', 'client']).withMessage('Role must be therapist or client'),
    body('phone').optional().matches(/^[6-9]\d{9}$/).withMessage('Invalid Indian mobile number'),
  ],
  validate,
  register
);

// Login
router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email required').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  login
);

// Protected
router.get('/me', protect, getMe);
router.patch(
  '/change-password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password required'),
    body('newPassword')
      .isLength({ min: 8 }).withMessage('New password must be at least 8 characters')
      .matches(/(?=.*[A-Z])(?=.*[0-9])/).withMessage('Must contain uppercase and number'),
  ],
  validate,
  changePassword
);

module.exports = router;
