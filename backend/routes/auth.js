const express = require('express');
const router = express.Router();
const multer = require('multer');
const {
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
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const {
  registerValidators,
  loginValidators,
  updateProfileValidators,
  changePasswordValidators,
} = require('../validators/authValidators');

// Multer: memory storage for avatar uploads (max 5MB, images only)
const avatarUpload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed for avatars'), false);
  },
});

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 */
router.post('/register', registerValidators, validate, registerUser);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     summary: Login with email/password → returns accessToken + sets HttpOnly refresh cookie
 *     tags: [Auth]
 */
router.post('/login',   loginValidators, validate, loginUser);

/**
 * @openapi
 * /api/auth/google:
 *   post:
 *     summary: Authenticate / register via Google ID Token
 *     tags: [Auth]
 */
router.post('/google', googleLogin);

/**
 * @openapi
 * /api/auth/refresh:
 *   post:
 *     summary: Silently refresh access token using HttpOnly cookie (no body needed)
 *     tags: [Auth]
 */
router.post('/refresh', refreshAccessToken);

/**
 * @openapi
 * /api/auth/demo-session:
 *   post:
 *     summary: Create a temporary guest demo session
 *     tags: [Auth]
 */
router.post('/demo-session', createDemoSession);

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     summary: Logout — revokes all refresh tokens for this user
 *     tags: [Auth]
 *     security: [{ bearerAuth: [] }]
 */
router.post('/logout',  protect, logout);

router.get('/me',    protect, getMe);
// Avatar upload via multipart/form-data OR regular JSON body for text fields
router.put('/me',    protect, avatarUpload.single('avatar'), updateProfile);
router.put('/change-password', protect, changePasswordValidators, validate, changePassword);
router.get('/users', protect, getAllUsers);

module.exports = router;
