const mongoose = require('mongoose');

const groupSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100,
  },
  description: {
    type: String,
    trim: true,
    default: '',
    maxlength: 300,
  },
  emoji: {
    type: String,
    default: '🏖',
  },
  groupType: {
    type: String,
    enum: ['TRIP', 'HOUSE', 'ONE_TIME', 'FOREVER'],
    default: 'ONE_TIME',
  },
  renewalDay: {
    type: Number,
    min: 1,
    max: 28,
    default: 1,
  },
  currency: {
    type: String,
    enum: ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'],
    default: 'INR',
  },
  members: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  inviteCode: {
    type: String,
    unique: true,
  },
  isArchived: {
    type: Boolean,
    default: false,
  },
  /**
   * Monotonically increasing version number. Incremented on every ledger-changing
   * operation (expense create/edit/delete, payment confirmed). Used by SettlementPlans
   * to detect staleness.
   */
  ledgerVersion: {
    type: Number,
    default: 0,
  },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, { timestamps: true });

groupSchema.index({ members: 1, isArchived: 1, updatedAt: -1 });

module.exports = mongoose.model('Group', groupSchema);
