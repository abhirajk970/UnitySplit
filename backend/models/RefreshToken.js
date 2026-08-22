const mongoose = require('mongoose');

/**
 * Persistent refresh token record.
 * Enables token rotation: each use of a refresh token invalidates the old one
 * and issues a new one. Detected replay (double-use) → revoke entire family.
 */
const refreshTokenSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  // The hashed refresh token value (never store raw token)
  tokenHash: {
    type: String,
    required: true,
  },
  // Token family: all tokens in a family share the same familyId.
  // If a token is replayed, the entire family is revoked.
  familyId: {
    type: String,
    required: true,
  },
  // Absolute expiry (matches JWT exp claim)
  expiresAt: {
    type: Date,
    required: true,
    index: { expireAfterSeconds: 0 }, // TTL index auto-deletes expired tokens
  },
  isRevoked: {
    type: Boolean,
    default: false,
  },
  // Device context for display in session management UI
  userAgent: { type: String, default: null },
  ip:        { type: String, default: null },
}, { timestamps: true });

refreshTokenSchema.index({ userId: 1, isRevoked: 1 });
refreshTokenSchema.index({ familyId: 1 });

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);
