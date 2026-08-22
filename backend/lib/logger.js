const winston = require('winston');

/**
 * Structured JSON logger using Winston.
 *
 * In production: outputs JSON to stdout (suitable for log aggregation services).
 * In development: pretty-prints with colors and timestamps for readability.
 */
const { combine, timestamp, json, colorize, simple, errors } = winston.format;

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  format: combine(
    errors({ stack: true }),
    timestamp(),
    process.env.NODE_ENV === 'production'
      ? json()
      : combine(colorize(), simple()),
  ),
  defaultMeta: {
    service: 'unitysplit-api',
    version: '2.0.0',
  },
  transports: [
    new winston.transports.Console(),
  ],
});

/**
 * Express middleware that injects a correlationId into each request
 * and logs HTTP events with structured fields.
 *
 * The correlationId flows through all log lines for a request,
 * making it trivial to trace a full request in a log aggregator.
 */
const correlationMiddleware = (req, res, next) => {
  // Accept from upstream proxy or generate new
  const correlationId = req.headers['x-correlation-id'] || require('uuid').v4();
  req.correlationId = correlationId;
  res.setHeader('x-correlation-id', correlationId);

  // Attach child logger to request so controllers can use req.log
  req.log = logger.child({ correlationId, path: req.path, method: req.method });

  const start = Date.now();

  res.on('finish', () => {
    req.log.info('http_request', {
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
      userAgent:  req.headers['user-agent'],
      ip:         req.ip,
    });
  });

  next();
};

module.exports = { logger, correlationMiddleware };
