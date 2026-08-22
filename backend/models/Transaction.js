const mongoose = require('mongoose');

/**
 * Represents an expense within a group or a personal IOU.
 *
 * IMPORTANT: All monetary values are stored as integer minor units (paise for INR, cents for USD, etc.)
 * e.g. ₹100.50 is stored as 10050. Divide by 100 for display.
 */
const transactionSchema = new mongoose.Schema({
  description: {
    type: String,
    required: true,
    trim: true,
  },
  // Total expense amount in minor units (integer, e.g. paise)
  amountMinor: {
    type: Number,
    required: true,
    min: [1, 'Amount must be at least 1 minor unit (e.g. 1 paise)'],
    validate: {
      validator: Number.isInteger,
      message: 'amountMinor must be an integer (minor currency units)',
    },
  },
  group: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    default: null,
  },
  paidBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  category: {
    type: String,
    enum: ['Food', 'Travel', 'Shopping', 'Utilities', 'Rent', 'Entertainment', 'Other'],
    default: 'Other',
  },
  splitType: {
    type: String,
    enum: ['EQUAL', 'EXACT', 'PERCENTAGE'],
    default: 'EQUAL',
  },
  currency: {
    type: String,
    enum: ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'],
    default: 'INR',
  },
  exchangeRate: {
    type: Number,
    default: 1.0,
  },
  splits: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Each participant's share in minor units (integer)
    amountMinor: {
      type: Number,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'split amountMinor must be an integer',
      },
    },
    percentage: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED'],
      default: 'PENDING',
    },
  }],
  // Optional: link back to a receipt import that created this expense
  receiptImportId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ReceiptImport',
    default: null,
  },
  expenseDate: {
    type:    Date,
    default: null,
  },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, { timestamps: true });

// Indexes for common queries
transactionSchema.index({ group: 1, createdAt: -1 });
transactionSchema.index({ paidBy: 1 });
transactionSchema.index({ 'splits.user': 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
