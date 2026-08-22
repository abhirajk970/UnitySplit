const client = require('prom-client');

/**
 * Prometheus metrics using prom-client.
 *
 * Exposes metrics at GET /metrics (should be protected in production).
 * Tracks: HTTP request durations, active WebSocket connections, and business-level counters.
 */

// Enable default Node.js runtime metrics (event loop lag, GC, memory, etc.)
const register = new client.Registry();
client.collectDefaultMetrics({ register });

// ── HTTP Metrics ──────────────────────────────────────────────────────────────

const httpRequestDuration = new client.Histogram({
  name:    'unitysplit_http_request_duration_seconds',
  help:    'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
  registers: [register],
});

const httpRequestTotal = new client.Counter({
  name:    'unitysplit_http_requests_total',
  help:    'Total HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [register],
});

// ── WebSocket Metrics ─────────────────────────────────────────────────────────

const activeSocketConnections = new client.Gauge({
  name:    'unitysplit_active_socket_connections',
  help:    'Number of active Socket.IO connections',
  registers: [register],
});

// ── Business Metrics ──────────────────────────────────────────────────────────

const expensesCreatedTotal = new client.Counter({
  name:    'unitysplit_expenses_created_total',
  help:    'Total expenses created',
  registers: [register],
});

const receiptsProcessedTotal = new client.Counter({
  name:    'unitysplit_receipts_processed_total',
  help:    'Total receipts processed',
  labelNames: ['status'],
  registers: [register],
});

const paymentsTotal = new client.Counter({
  name:    'unitysplit_payments_total',
  help:    'Total payment proposals',
  labelNames: ['status'],
  registers: [register],
});

/**
 * Express middleware to track HTTP request durations.
 * Mount early in middleware chain to capture full request timing.
 */
const metricsMiddleware = (req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route    = req.route?.path || req.path || 'unknown';
    const labels   = { method: req.method, route, status_code: res.statusCode };

    httpRequestDuration.observe(labels, duration);
    httpRequestTotal.inc(labels);
  });
  next();
};

/**
 * Mount the /metrics endpoint.
 * In production, protect this endpoint (add IP allowlist or auth).
 *
 * @param {import('express').Application} app
 */
function setupMetrics(app) {
  app.get('/metrics', async (req, res) => {
    // Only allow in non-production or with a metrics secret header
    if (
      process.env.NODE_ENV === 'production' &&
      req.headers['x-metrics-secret'] !== process.env.METRICS_SECRET
    ) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    res.set('Content-Type', register.contentType);
    res.end(await register.metrics());
  });

  console.log('📊 Prometheus metrics available at /metrics');
}

module.exports = {
  register,
  metricsMiddleware,
  setupMetrics,
  metrics: {
    activeSocketConnections,
    expensesCreatedTotal,
    receiptsProcessedTotal,
    paymentsTotal,
  },
};
