const mongoose = require('mongoose');

/**
 * A named, versioned snapshot of the settlement plan for a group.
 * Calculated from a specific ledgerVersion, immutable after creation.
 *
 * Becomes STALE when the group's ledgerVersion advances beyond this plan's version.
 * Historical plans are kept for audit purposes.
 */
const settlementPlanSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
  },
  // Human-readable name, e.g. "Goa Trip — Final Plan"
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  // The group's ledgerVersion at time of snapshot — immutable
  ledgerVersion: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    enum: ['ACTIVE', 'STALE', 'ARCHIVED'],
    default: 'ACTIVE',
  },
  /**
   * The computed settlement edges at snapshot time.
   * Each edge: { from: userId, to: userId, amountMinor: number }
   */
  edges: [{
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amountMinor: {
      type: Number,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'amountMinor must be an integer',
      },
    },
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // Set when ledgerVersion advances past this plan's version
  staleAt: {
    type: Date,
    default: null,
  },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, { timestamps: true });

settlementPlanSchema.index({ groupId: 1, status: 1, createdAt: -1 });
settlementPlanSchema.index({ groupId: 1, ledgerVersion: 1 });

module.exports = mongoose.model('SettlementPlan', settlementPlanSchema);
