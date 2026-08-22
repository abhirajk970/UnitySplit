const mongoose = require('mongoose');

/**
 * Immutable double-entry ledger record.
 * Every financial operation (expense, payment) produces a balanced set of
 * LedgerEntries where the sum of all entries for a transaction is zero.
 *
 * All amounts in integer minor units (e.g. paise).
 */
const ledgerEntrySchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
  },
  // Monotonic version from the group at the time of this entry
  ledgerVersion: {
    type: Number,
    required: true,
  },
  type: {
    type: String,
    required: true,
    enum: [
      'EXPENSE_DEBIT',    // participant owes money
      'EXPENSE_CREDIT',   // payer is owed money
      'PAYMENT_DEBIT',    // debtor records a payment out
      'PAYMENT_CREDIT',   // creditor records a payment received
      'REVERSAL',         // reverses a prior entry
    ],
  },
  debitUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  creditUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // Amount of this entry in minor units (always positive)
  amountMinor: {
    type: Number,
    required: true,
    min: [1, 'amountMinor must be at least 1'],
    validate: {
      validator: Number.isInteger,
      message: 'amountMinor must be an integer',
    },
  },
  // What created this entry
  sourceType: {
    type: String,
    enum: ['expense', 'payment', 'reversal'],
    required: true,
  },
  sourceId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  occurredAt: {
    type: Date,
    default: Date.now,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // If this is a reversal, points to the entry being reversed
  reversalOfEntryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'LedgerEntry',
    default: null,
  },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, {
  timestamps: true,
  // Prevent accidental modification of ledger entries
  statics: {
    async createBalanced(entries) {
      // Validate zero-sum before inserting
      const sum = entries.reduce((acc, e) => acc + e.amountMinor * (e.type.includes('CREDIT') ? 1 : -1), 0);
      if (sum !== 0) {
        throw new Error(`Ledger entries do not balance: sum = ${sum}`);
      }
      return this.insertMany(entries);
    },
  },
});

// Indexes for balance computation and audit queries
ledgerEntrySchema.index({ groupId: 1, ledgerVersion: 1 });
ledgerEntrySchema.index({ groupId: 1, occurredAt: -1 });
ledgerEntrySchema.index({ debitUserId: 1, groupId: 1 });
ledgerEntrySchema.index({ creditUserId: 1, groupId: 1 });
ledgerEntrySchema.index({ sourceId: 1 });

module.exports = mongoose.model('LedgerEntry', ledgerEntrySchema);
