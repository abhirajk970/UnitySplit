const User = require('../models/User');
const { AppError } = require('../middleware/errorHandler');
const authService = require('../services/authService');
const { uploadAvatar, deleteAvatar } = require('../services/cloudinaryService');
const Friendship = require('../models/Friendship');
const demoService = require('../services/demoService');

// ── Cookie helpers ────────────────────────────────────────────────────────────

const REFRESH_COOKIE = 'refreshToken';
const COOKIE_OPTS = {
  httpOnly:  true,
  secure:    process.env.NODE_ENV === 'production',
  sameSite:  'strict',
  maxAge:    30 * 24 * 60 * 60 * 1000, // 30 days
  path:      '/api/auth/refresh',        // Only sent on refresh requests
};

function setRefreshCookie(res, token) {
  res.cookie(REFRESH_COOKIE, token, COOKIE_OPTS);
}

function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE, { ...COOKIE_OPTS, maxAge: 0 });
}

function getRequestMeta(req) {
  return {
    ip:        req.ip,
    userAgent: req.headers['user-agent'] || null,
  };
}

// ── Controllers ───────────────────────────────────────────────────────────────

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    const { user, accessToken, refreshToken } = await authService.register(
      name, email, password, getRequestMeta(req),
    );

    setRefreshCookie(res, refreshToken);

    res.status(201).json({
      success: true,
      token:   accessToken, // keep 'token' key for frontend compatibility
      _id:     user._id,
      name:    user.name,
      email:   user.email,
      avatar:  user.avatar,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate a user
// @route   POST /api/auth/login
// @access  Public
const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const { user, accessToken, refreshToken } = await authService.login(
      email, password, getRequestMeta(req),
    );

    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      token:   accessToken,
      _id:     user._id,
      name:    user.name,
      email:   user.email,
      avatar:  user.avatar,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Refresh access token using HttpOnly refresh token cookie
// @route   POST /api/auth/refresh
// @access  Public (cookie required)
const refreshAccessToken = async (req, res, next) => {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE];
    if (!rawToken) return next(new AppError('No refresh token found', 401));

    const { accessToken, refreshToken, user } = await authService.rotateRefreshToken(
      rawToken, getRequestMeta(req),
    );

    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      token:   accessToken,
      _id:     user._id,
      name:    user.name,
      email:   user.email,
      avatar:  user.avatar,
    });
  } catch (error) {
    clearRefreshCookie(res);
    next(error);
  }
};

// @desc    Create a temporary guest demo session
// @route   POST /api/auth/demo-session
// @access  Public
const createDemoSession = async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || !name.trim()) {
      return next(new AppError('Please enter a name to start the demo workspace', 400));
    }

    const { user, accessToken, refreshToken } = await demoService.createDemoWorkspace(
      name.trim(),
      getRequestMeta(req).ip,
      getRequestMeta(req).userAgent
    );

    setRefreshCookie(res, refreshToken);

    res.status(201).json({
      success: true,
      token:   accessToken,
      _id:     user._id,
      name:    user.name,
      email:   user.email,
      avatar:  user.avatar,
      isDemo:  true,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Logout — revoke all sessions
// @route   POST /api/auth/logout
// @access  Private
const logout = async (req, res, next) => {
  try {
    await authService.revokeAllSessions(req.user.id);
    clearRefreshCookie(res);
    res.json({ success: true, message: 'Logged out from all devices' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user profile
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) return next(new AppError('User not found', 404));
    res.status(200).json({ success: true, ...user.toObject() });
  } catch (error) {
    next(error);
  }
};

// @desc    Update user profile (name, bio, currency, timezone, avatar)
// @route   PUT /api/auth/me   (supports multipart/form-data for avatar upload)
// @access  Private
const updateProfile = async (req, res, next) => {
  try {
    const { name, bio, currencyPreference, timezone, isProfilePublic } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) return next(new AppError('User not found', 404));

    if (name             !== undefined) user.name             = name;
    if (bio              !== undefined) user.bio              = bio;
    if (currencyPreference !== undefined) user.currencyPreference = currencyPreference;
    if (timezone         !== undefined) user.timezone         = timezone;
    if (isProfilePublic  !== undefined) user.isProfilePublic  = isProfilePublic;

    // ── Avatar upload ──────────────────────────────────────────────────────
    if (req.file) {
      // Delete old avatar from Cloudinary if it exists
      if (user.avatarPublicId) {
        await deleteAvatar(user.avatarPublicId);
      }
      const { url, publicId } = await uploadAvatar(req.file.buffer, user._id.toString());
      user.avatar         = url;
      user.avatarPublicId = publicId;
    }

    await user.save();

    const updated = user.toObject();
    delete updated.password;

    res.status(200).json({ success: true, ...updated });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password (also revokes all refresh tokens for security)
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res, next) => {
  try {
    const bcrypt = require('bcryptjs');
    const { oldPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) return next(new AppError('User not found', 404));

    const isMatch = await bcrypt.compare(oldPassword, user.password);
    if (!isMatch) return next(new AppError('Current password is incorrect', 400));

    const salt = await bcrypt.genSalt(12);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    // Revoke all refresh tokens so other sessions must re-login
    await authService.revokeAllSessions(req.user.id);
    clearRefreshCookie(res);

    res.status(200).json({ success: true, message: 'Password updated. Please log in again.' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get users for member picker or people search
// @route   GET /api/auth/users?search=...&limit=20&scope=friends|all
// @access  Private
//
// scope=friends (default): returns only accepted friends → used in group member picker
// scope=all:               returns all users by search  → used in Find People tab
const getAllUsers = async (req, res, next) => {
  try {
    const search = req.query.search || '';
    const limit  = Math.min(parseInt(req.query.limit) || 50, 100);
    const scope  = req.query.scope || 'friends';

    let users = [];

    if (scope === 'friends') {
      // Return accepted friends only (fast path for group creation)
      const friendIds = await Friendship.getFriendIds(req.user.id);
      const query = { _id: { $in: friendIds } };

      if (search.trim()) {
        const regex = new RegExp(search.trim(), 'i');
        query.$or = [{ name: regex }, { email: regex }];
      }

      users = await User.find(query).select('-password -avatarPublicId').limit(limit).sort({ name: 1 });
    } else {
      // scope=all — search all public profiles (Find People feature)
      const query = {
        _id:             { $ne: req.user.id },
        isProfilePublic: true,
      };

      if (search.trim()) {
        const regex = new RegExp(search.trim(), 'i');
        query.$or = [{ name: regex }, { email: regex }];
      }

      users = await User.find(query).select('-password -avatarPublicId').limit(limit).sort({ name: 1 });

      // Annotate each user with friendship status toward current user
      const friendIds = await Friendship.getFriendIds(req.user.id);
      const pendingSent = await Friendship.find({
        requester: req.user.id,
        status:    'PENDING',
      }).select('recipient');
      const pendingSentIds = pendingSent.map((f) => f.recipient.toString());

      users = users.map((u) => ({
        ...u.toObject(),
        friendshipStatus: friendIds.includes(u._id.toString())
          ? 'ACCEPTED'
          : pendingSentIds.includes(u._id.toString())
            ? 'PENDING'
            : 'NONE',
      }));
    }

    res.status(200).json({ success: true, count: users.length, users });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate / Register user with Google OAuth ID Token
// @route   POST /api/auth/google
// @access  Public
const googleLogin = async (req, res, next) => {
  try {
    const { idToken, token } = req.body;
    const { user, accessToken, refreshToken } = await authService.googleAuth(
      idToken || token, getRequestMeta(req)
    );

    setRefreshCookie(res, refreshToken);

    res.json({
      success: true,
      token:   accessToken,
      _id:     user._id,
      name:    user.name,
      email:   user.email,
      avatar:  user.avatar,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerUser,
  loginUser,
  googleLogin,
  refreshAccessToken,
  createDemoSession,
  logout,
  getMe,
  updateProfile,
  changePassword,
  getAllUsers,
};
