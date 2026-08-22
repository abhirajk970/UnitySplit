const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type:     String,
    required: true,
    trim:     true,
  },
  email: {
    type:      String,
    required:  true,
    unique:    true,
    trim:      true,
    lowercase: true,
  },
  password: {
    type:     String,
    required: false,
  },
  // ── OAuth Fields ──────────────────────────────────────────────────────────
  authProvider: {
    type:    String,
    enum:    ['local', 'google'],
    default: 'local',
  },
  googleId: {
    type:    String,
    default: null,
    sparse:  true,
  },
  // ── Profile ──────────────────────────────────────────────────────────────
  avatar: {
    type:    String,
    default: null, // Full Cloudinary secure URL
  },
  avatarPublicId: {
    type:    String,
    default: null, // Cloudinary public_id for managed deletion/replacement
  },
  bio: {
    type:      String,
    default:   '',
    maxlength: 160,
    trim:      true,
  },
  upiId: {
    type:      String,
    default:   '',
    trim:      true,
  },
  isProfilePublic: {
    type:    Boolean,
    default: true, // Non-friends can find this user in search
  },
  // ── Preferences ───────────────────────────────────────────────────────────
  currencyPreference: {
    type:    String,
    enum:    ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'],
    default: 'INR',
  },
  isDemo: {
    type:    Boolean,
    default: false,
  },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 }, // TTL index to auto-delete after expiresAt datetime
  },
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
