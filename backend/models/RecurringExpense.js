const mongoose = require('mongoose');

const monthlyOverrideSchema = new mongoose.Schema({
  month: {
    type: String, // format YYYY-MM e.g. "2026-07"
    required: true,
  },
  amountMinor: {
    type: Number,
    required: true,
  },
  status: {
    type: String,
    enum: ['APPROVED', 'PENDING'],
    default: 'APPROVED',
  },
  requestedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
}, { _id: true, timestamps: true });

const recurringExpenseSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
  },
  description: {
    type: String,
    required: true,
    trim: true,
  },
  amountMinor: {
    type: Number,
    required: true,
    min: 1,
  },
  category: {
    type: String,
    enum: ['Food', 'Travel', 'Shopping', 'Utilities', 'Rent', 'Entertainment', 'Other'],
    default: 'Utilities',
  },
  paidBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  participants: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  frequency: {
    type: String,
    enum: ['WEEKLY', 'MONTHLY'],
    default: 'MONTHLY',
  },
  nextRunDate: {
    type: Date,
    required: true,
  },
  renewalDay: {
    type: Number,
    min: 1,
    max: 28,
    default: 1,
  },
  overrides: [monthlyOverrideSchema],
  isActive: {
    type: Boolean,
    default: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
}, { timestamps: true });

module.exports = mongoose.model('RecurringExpense', recurringExpenseSchema);
