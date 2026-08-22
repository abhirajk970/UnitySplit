const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

dotenv.config({ path: path.resolve(__dirname, '.env') });

// Validate required env vars at startup
const requiredEnv = ['MONGODB_URI', 'JWT_SECRET'];
for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.error(`❌ Missing required environment variable: ${key}`);
    process.exit(1);
  }
}

const app = express();
const httpServer = http.createServer(app);
const PORT = process.env.PORT || 5000;

// ── Security Headers ────────────────────────────────────────────────────────
app.use(helmet({
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
}));

// ── Observability: Logger + Correlation ID ─────────────────────────────────
const { correlationMiddleware } = require('./lib/logger');
const { metricsMiddleware, setupMetrics } = require('./lib/metrics');
app.use(correlationMiddleware);
app.use(metricsMiddleware);

// ── HTTP Request Logging ──────────────────────────────────────────────────

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}

// ── CORS ──────────────────────────────────────────────────────────────────
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
app.use(cors({
  origin:      CLIENT_ORIGIN,
  credentials: true,
}));

// ── Body Parsing ──────────────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: false }));
app.use(require('cookie-parser')()); // needed for HttpOnly refresh token cookie


// ── Rate Limiting ────────────────────────────────────────────────────────
const isTest = process.env.NODE_ENV === 'test';

const globalLimiter = isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 200,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, message: 'Too many requests, please try again later.' },
    });

const authLimiter = isTest
  ? (req, res, next) => next()
  : rateLimit({
      windowMs: 15 * 60 * 1000,
      max: process.env.NODE_ENV === 'production' ? 15 : 100,
      standardHeaders: true,
      legacyHeaders: false,
      message: { success: false, message: 'Too many auth attempts, please wait 15 minutes.' },
    });

app.use(globalLimiter);

// ── OpenAPI Docs ──────────────────────────────────────────────────────────
const { setupSwagger } = require('./docs/swagger');
setupSwagger(app);

// ── Routes ────────────────────────────────────────────────────────────────
app.use('/api/auth',         authLimiter, require('./routes/auth'));
app.use('/api/groups',       require('./routes/groups'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/settlements',  require('./routes/settlements'));
app.use('/api/payments',     require('./routes/payments'));
app.use('/api/receipts',     require('./routes/receipts'));
app.use('/api/friends',      require('./routes/friends'));


// ── Prometheus Metrics ────────────────────────────────────────────────────
setupMetrics(app);

// ── Health Check ─────────────────────────────────────────────────────────

app.get('/health', (req, res) => {
  res.json({
    success:   true,
    status:    'UnitySplit API is running',
    version:   '2.0.0',
    env:       process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
});

// ── 404 Handler ───────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.method} ${req.originalUrl} not found` });
});

// ── Centralized Error Handler ─────────────────────────────────────────────
const { errorHandler } = require('./middleware/errorHandler');
app.use(errorHandler);

// ── Database & Server Start ───────────────────────────────────────────────
console.log('⏳ Connecting to MongoDB...');
mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
  .then(() => {
    console.log('✅ Connected to MongoDB');

    // Attach Socket.IO to the HTTP server (after DB is ready)
    const { setupSocket } = require('./socket/index');
    const io = setupSocket(httpServer, CLIENT_ORIGIN);

    // Make io available to controllers via app.locals
    app.locals.io = io;

    // Initialize Recurring Subscriptions Cron Worker
    const { initRecurringCron } = require('./workers/recurringCron');
    initRecurringCron(io);

    httpServer.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use by another process.`);
        console.error(`💡 Free port ${PORT} or run 'PORT=5001 npm run dev' to use another port.`);
        process.exit(1);
      } else {
        console.error('Server error:', err);
      }
    });

    httpServer.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
      console.log(`🔌 Socket.IO ready`);
    });

    // ── Graceful Shutdown ────────────────────────────────────────────────
    const shutdown = (signal) => {
      console.log(`\n${signal} received. Shutting down gracefully...`);
      httpServer.close(() => {
        mongoose.connection.close(false, () => {
          console.log('MongoDB connection closed. Process exiting.');
          process.exit(0);
        });
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT',  () => shutdown('SIGINT'));
  })
  .catch((err) => {
    console.error('❌ Error connecting to MongoDB:', err.message);
    process.exit(1);
  });

module.exports = app; // for testing
