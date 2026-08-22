const mongoose = require('mongoose');

/**
 * Represents a real-world payment between two group members.
 * Goes through PROPOSED → CONFIRMED | REJECTED lifecycle.
 *
 * When CONFIRMED, LedgerEntries are created to offset the debt.
 * All amounts in integer minor units.
 */
const paymentSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
  },
  fromUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  toUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // Amount being paid, in minor units
  amountMinor: {
    type: Number,
    required: true,
    min: [1, 'amountMinor must be at least 1'],
    validate: {
      validator: Number.isInteger,
      message: 'amountMinor must be an integer',
    },
  },
  status: {
    type: String,
    enum: ['PROPOSED', 'CONFIRMED', 'REJECTED'],
    default: 'PROPOSED',
  },
  // Optional: URL to proof of payment (Cloudinary URL)
  proofUrl: {
    type: String,
    default: null,
  },
  note: {
    type: String,
    default: '',
    maxlength: 300,
  },
  confirmedAt: {
    type: Date,
    default: null,
  },
  rejectedAt: {
    type: Date,
    default: null,
  },
  // Idempotency key for this payment proposal
  idempotencyKey: {
    type: String,
    default: null,
    index: true,
  },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, { timestamps: true });

paymentSchema.index({ groupId: 1, status: 1, createdAt: -1 });
paymentSchema.index({ fromUserId: 1, groupId: 1 });
paymentSchema.index({ toUserId: 1, groupId: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
