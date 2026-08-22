const mongoose = require('mongoose');

/**
 * Transactional Outbox pattern.
 * Every financial write saves an OutboxEvent in the same DB session.
 * A background publisher picks up PENDING events and publishes to Kafka/Redpanda.
 * This ensures no events are lost even if the publisher crashes after the DB write.
 */
const outboxEventSchema = new mongoose.Schema({
  eventType: {
    type: String,
    required: true,
    // e.g. 'expense.created', 'payment.confirmed', 'receipt.processed'
  },
  payload: {
    type: mongoose.Schema.Types.Mixed,
    required: true,
  },
  status: {
    type: String,
    enum: ['PENDING', 'PUBLISHED', 'FAILED'],
    default: 'PENDING',
  },
  attempts: {
    type: Number,
    default: 0,
  },
  lastAttemptAt: {
    type: Date,
    default: null,
  },
  publishedAt: {
    type: Date,
    default: null,
  },
  errorMessage: {
    type: String,
    default: null,
  },
}, { timestamps: true });

outboxEventSchema.index({ status: 1, createdAt: 1 }); // for polling PENDING events
outboxEventSchema.index({ eventType: 1 });

module.exports = mongoose.model('OutboxEvent', outboxEventSchema);
