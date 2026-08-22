const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const { AppError } = require('../middleware/errorHandler');

const ACCESS_EXPIRES  = process.env.JWT_ACCESS_EXPIRES  || '7d';
const REFRESH_EXPIRES = process.env.JWT_REFRESH_EXPIRES || '30d';
const REFRESH_EXPIRES_MS = 30 * 24 * 60 * 60 * 1000; // 30 days in ms

// ── Token helpers ──────────────────────────────────────────────────────────

function generateAccessToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role || 'user' },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_EXPIRES },
  );
}

/**
 * Generate a cryptographically secure opaque refresh token.
 * Returns both the raw token (sent to client) and its SHA-256 hash (stored in DB).
 */
function generateRefreshToken() {
  const raw  = crypto.randomBytes(64).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

function hashToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

// ── Service methods ──────────────────────────────────────────────────────────

/**
 * Create a complete auth session: access token + persisted refresh token.
 * @param {object} user - Mongoose User document
 * @param {object} meta - { ip, userAgent }
 * @param {string} [familyId] - Provide when rotating; creates a new token in the same family
 * @returns {{ accessToken: string, refreshToken: string }}
 */
async function createSession(user, meta = {}, familyId = null) {
  const accessToken  = generateAccessToken(user);
  const { raw, hash } = generateRefreshToken();
  const family = familyId || crypto.randomUUID();

  await RefreshToken.create({
    userId:    user._id,
    tokenHash: hash,
    familyId:  family,
    expiresAt: new Date(Date.now() + REFRESH_EXPIRES_MS),
    userAgent: meta.userAgent || null,
    ip:        meta.ip || null,
  });

  return { accessToken, refreshToken: raw };
}

/**
 * Rotate a refresh token:
 * 1. Validate raw token → find DB record by hash
 * 2. Check not expired / not revoked
 * 3. Detect replay: if token was already used (not found), revoke entire family
 * 4. Mark old token revoked, issue new pair in same family
 *
 * @param {string} rawToken
 * @param {object} meta
 * @returns {{ accessToken: string, refreshToken: string, user: object }}
 */
async function rotateRefreshToken(rawToken, meta = {}) {
  const hash = hashToken(rawToken);
  const record = await RefreshToken.findOne({ tokenHash: hash });

  if (!record) {
    // Token not found — could be replay attack. Revoke the family if we can determine it.
    throw new AppError('Invalid refresh token', 401);
  }

  if (record.isRevoked) {
    // REPLAY DETECTED: this token was already used. Revoke entire family.
    await RefreshToken.updateMany(
      { familyId: record.familyId },
      { $set: { isRevoked: true } },
    );
    throw new AppError('Refresh token reuse detected. All sessions in this family have been revoked. Please log in again.', 401);
  }

  if (record.expiresAt < new Date()) {
    throw new AppError('Refresh token expired. Please log in again.', 401);
  }

  // Revoke the consumed token
  record.isRevoked = true;
  await record.save();

  const user = await User.findById(record.userId).select('-password');
  if (!user) throw new AppError('User not found', 401);

  // Issue new pair in same family
  const { accessToken, refreshToken } = await createSession(user, meta, record.familyId);

  return { accessToken, refreshToken, user };
}

/**
 * Revoke all refresh tokens for a user (full logout).
 */
async function revokeAllSessions(userId) {
  await RefreshToken.updateMany({ userId, isRevoked: false }, { $set: { isRevoked: true } });
}

/**
 * Register a new user.
 */
async function register(name, email, password, meta = {}) {
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw new AppError('Email is already registered', 409);

  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  const user = await User.create({
    name,
    email: email.toLowerCase(),
    password: passwordHash,
  });

  const session = await createSession(user, meta);
  return { user, ...session };
}

/**
 * Login an existing user.
 */
async function login(email, password, meta = {}) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new AppError('Invalid credentials', 401);

  if (!user.password) {
    throw new AppError('This account was created using social login. Please sign in with Google or GitHub.', 400);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) throw new AppError('Invalid credentials', 401);

  const session = await createSession(user, meta);
  return { user, ...session };
}

/**
 * Authenticate or register a user via Google OAuth ID Token.
 */
async function googleAuth(idToken, meta = {}) {
  if (!idToken) {
    throw new AppError('Google ID Token is required', 400);
  }

  let payload;
  try {
    const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    const data = await res.json();
    if (!res.ok) {
      console.error('❌ Google Tokeninfo API failed:', data);
      throw new Error(data.error_description || data.error || 'Google token verification failed');
    }
    payload = data;
  } catch (err) {
    console.error('❌ Google Auth Error:', err.message);
    throw new AppError(`Invalid or expired Google token: ${err.message}`, 401);
  }

  const { sub: googleId, email, name, picture } = payload;
  if (!email) {
    throw new AppError('Google profile does not contain an email address', 400);
  }

  const cleanEmail = email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId }, { email: cleanEmail }] });

  if (user) {
    let updated = false;
    if (!user.googleId) {
      user.googleId = googleId;
      updated = true;
    }
    if (!user.avatar && picture) {
      user.avatar = picture;
      updated = true;
    }
    if (updated) await user.save();
  } else {
    user = await User.create({
      name: name || cleanEmail.split('@')[0],
      email: cleanEmail,
      googleId,
      authProvider: 'google',
      avatar: picture || null,
    });
  }

  const session = await createSession(user, meta);
  return { user, ...session };
}

module.exports = {
  register,
  login,
  googleAuth,
  createSession,
  rotateRefreshToken,
  revokeAllSessions,
};
