const mongoose = require('mongoose');

/**
 * Chat messages tied to financial context:
 * - Group-level chat (threadType: 'group')
 * - Expense-level discussions (threadType: 'expense')
 * - Settlement plan discussions (threadType: 'settlement-plan')
 *
 * Messages are persisted BEFORE being broadcast over Socket.IO.
 * The socket is a delivery mechanism, not the source of truth.
 */
const messageSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  text: {
    type: String,
    required: true,
    trim: true,
    maxlength: 2000,
  },
  // What context does this message belong to?
  threadType: {
    type: String,
    enum: ['group', 'expense', 'settlement-plan'],
    default: 'group',
  },
  // ID of the expense or settlement plan, if threadType is not 'group'
  threadId: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
  },
  // Users who have read this message
  readBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, { timestamps: true });

// Cursor pagination: sort by _id descending
messageSchema.index({ groupId: 1, threadType: 1, threadId: 1, _id: -1 });
messageSchema.index({ groupId: 1, _id: -1 });

module.exports = mongoose.model('Message', messageSchema);
