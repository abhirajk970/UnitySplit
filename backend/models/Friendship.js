const mongoose = require('mongoose');

/**
 * Friendship — directed request that becomes a bidirectional connection.
 *
 * Flow:
 *   A sends request → { requester: A, recipient: B, status: 'PENDING' }
 *   B accepts       → status → 'ACCEPTED'
 *   Either unfriends → document deleted
 *
 * Friends list query: find all ACCEPTED friendships where user is requester OR recipient.
 *
 * Statuses:
 *   PENDING  — request sent, awaiting response
 *   ACCEPTED — both are friends
 *   DECLINED — recipient declined (requester can re-send after 24h)
 *   BLOCKED  — recipient blocked requester (requester cannot send again)
 */
const friendshipSchema = new mongoose.Schema({
  requester: {
    type:     mongoose.Schema.Types.ObjectId,
    ref:      'User',
    required: true,
  },
  recipient: {
    type:     mongoose.Schema.Types.ObjectId,
    ref:      'User',
    required: true,
  },
  status: {
    type:    String,
    enum:    ['PENDING', 'ACCEPTED', 'DECLINED', 'BLOCKED'],
    default: 'PENDING',
  },
  // Optional message sent with the friend request
  message: {
    type:      String,
    default:   '',
    maxlength: 200,
    trim:      true,
  },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, { timestamps: true });

// ── Indexes ────────────────────────────────────────────────────────────────────

// Prevent duplicate requests between the same pair
friendshipSchema.index({ requester: 1, recipient: 1 }, { unique: true });

// Efficient lookup of incoming requests for a recipient
friendshipSchema.index({ recipient: 1, status: 1 });

// Efficient lookup of outgoing requests from a requester
friendshipSchema.index({ requester: 1, status: 1 });

// ── Statics ────────────────────────────────────────────────────────────────────

/**
 * Get all accepted friends for a user as an array of user IDs.
 * @param {string} userId
 * @returns {string[]}
 */
friendshipSchema.statics.getFriendIds = async function (userId) {
  const friendships = await this.find({
    status: 'ACCEPTED',
    $or: [{ requester: userId }, { recipient: userId }],
  }).select('requester recipient');

  return friendships.map((f) =>
    f.requester.toString() === userId.toString()
      ? f.recipient.toString()
      : f.requester.toString(),
  );
};

/**
 * Check if two users are friends.
 * @param {string} userA
 * @param {string} userB
 * @returns {boolean}
 */
friendshipSchema.statics.areFriends = async function (userA, userB) {
  const doc = await this.findOne({
    status: 'ACCEPTED',
    $or: [
      { requester: userA, recipient: userB },
      { requester: userB, recipient: userA },
    ],
  });
  return !!doc;
};

module.exports = mongoose.model('Friendship', friendshipSchema);
