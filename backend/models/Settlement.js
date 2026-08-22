const mongoose = require('mongoose');

/**
 * Tracks real-world payment settlements between users within a group.
 * Created when a user marks that they have physically paid another user.
 *
 * IMPORTANT: amountMinor is stored in integer minor units (e.g. paise).
 */
const settlementSchema = new mongoose.Schema({
  group: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
  },
  fromUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  toUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // Amount paid, in minor units (integer)
  amountMinor: {
    type: Number,
    required: true,
    min: [1, 'Amount must be at least 1 minor unit'],
    validate: {
      validator: Number.isInteger,
      message: 'amountMinor must be an integer (minor currency units)',
    },
  },
  note: {
    type: String,
    default: '',
    maxlength: 200,
  },
  settledAt: {
    type: Date,
    default: Date.now,
  },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, { timestamps: true });

settlementSchema.index({ group: 1, settledAt: -1 });

module.exports = mongoose.model('Settlement', settlementSchema);
