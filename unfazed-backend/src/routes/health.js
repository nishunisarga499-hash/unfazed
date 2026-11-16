/**
 * health.js – GET /api/health route.
 */
const { Router } = require('express');
const { sendSuccess } = require('../utils/apiResponse');

const router = Router();

router.get('/', (req, res) => {
  sendSuccess(res, {
    message: 'Unfazed API is healthy',
    data: {
      status: 'ok',
      environment: process.env.NODE_ENV,
      timestamp: new Date().toISOString(),
      version: '1.0.0',
    },
  });
});

module.exports = router;
