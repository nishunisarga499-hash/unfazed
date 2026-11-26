/**
 * app.js – Express application factory.
 * Registers global middleware and API routes for Unfazed platform.
 */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const errorHandler = require('./middleware/errorHandler');
const healthRouter = require('./routes/health');
const authRouter = require('./routes/auth');
const therapistsRouter = require('./routes/therapists');
const schedulingRouter = require('./routes/scheduling');
const clientsRouter = require('./routes/clients');
const paymentsRouter = require('./routes/payments');
const notesRouter = require('./routes/notes');
const chatRouter = require('./routes/chat');
const notificationsRouter = require('./routes/notifications');
const analyticsRouter = require('./routes/analytics');
const subscriptionsRouter = require('./routes/subscriptions');

const app = express();

app.use(helmet());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  'http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174,http://localhost:3000'
).split(',');

app.use(
  cors({
    origin: (origin, cb) => {
      // Allow requests with no origin (like Postman or curl) or any localhost/127.0.0.1 port in development
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        (process.env.NODE_ENV !== 'production' &&
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
      ) {
        return cb(null, true);
      }
      cb(new Error(`CORS: origin ${origin} not allowed`));
    },
    credentials: true,
  })
);

app.use(
  express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString();
    },
  })
);
app.use(express.urlencoded({ extended: true }));

// ── API Routes ─────────────────────────────────────────────────────────────
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/therapists', therapistsRouter);
app.use('/api/therapist', therapistsRouter); // Alias
app.use('/api/scheduling', schedulingRouter);
app.use('/api/clients', clientsRouter);
app.use('/api/payments', paymentsRouter);
app.use('/payments', paymentsRouter); // Alias
app.use('/api/api/payments', paymentsRouter); // Safety alias for double-prefix
app.use('/api/notes', notesRouter);
app.use('/api/chat', chatRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/subscriptions', subscriptionsRouter);
app.use('/api/subscription', subscriptionsRouter); // Alias

// ── 404 Handler ────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ── Centralised Error Handler (must be last) ───────────────────────────────
app.use(errorHandler);

module.exports = app;
