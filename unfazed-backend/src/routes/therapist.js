/**
 * therapist.js – Private therapist profile routes.
 * All routes require: protect + authorise('therapist')
 */
const { Router } = require('express');
const { body } = require('express-validator');
const {
  getMyProfile,
  updateMyProfile,
  updateUserInfo,
} = require('../controllers/therapistController');
const { protect, authorise } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = Router();
router.use(protect, authorise('therapist'));

router.get('/profile', getMyProfile);
router.patch(
  '/profile',
  [
    body('bio').optional().isLength({ max: 1000 }),
    body('sessionFee').optional().isNumeric().withMessage('Session fee must be a number'),
    body('sessionDurationMins').optional().isInt({ min: 15, max: 180 }),
    body('slug').optional().isLength({ min: 3, max: 50 }).isAlphanumeric('en-US', { ignore: '-' }).withMessage('Invalid slug format'),
  ],
  validate,
  updateMyProfile
);
router.patch('/user', updateUserInfo);

module.exports = router;
