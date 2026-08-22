const express = require('express');
const multer = require('multer');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  uploadAndProcess,
  getReceiptImport,
  confirmReceiptImport,
  getUploadParams,
  demoUploadAndProcess,
} = require('../controllers/receiptController');

// Multer — store file in memory buffer (passed to Cloudinary stream)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Use JPEG, PNG, WebP, HEIC, or PDF.'), false);
    }
  },
});

/**
 * @openapi
 * /api/receipts/upload-params:
 *   get:
 *     summary: Get signed Cloudinary upload parameters for direct browser upload
 *     tags: [Receipts]
 *     security: [{ bearerAuth: [] }]
 */
router.get('/upload-params', protect, getUploadParams);

/**
 * @openapi
 * /api/receipts:
 *   post:
 *     summary: Upload a receipt image/PDF and trigger OCR processing
 *     tags: [Receipts]
 *     security: [{ bearerAuth: [] }]
 */
router.post('/', protect, upload.single('receipt'), uploadAndProcess);

/**
 * @openapi
 * /api/receipts/demo-upload:
 *   post:
 *     summary: Create a mock pre-parsed receipt import draft for demo testing
 *     tags: [Receipts]
 *     security: [{ bearerAuth: [] }]
 */
router.post('/demo-upload', protect, demoUploadAndProcess);

/**
 * @openapi
 * /api/receipts/{id}:
 *   get:
 *     summary: Poll receipt import status
 *     tags: [Receipts]
 *     security: [{ bearerAuth: [] }]
 */
router.get('/:id', protect, getReceiptImport);

/**
 * @openapi
 * /api/receipts/{id}/confirm:
 *   post:
 *     summary: Confirm receipt with corrections and create expense(s)
 *     tags: [Receipts]
 *     security: [{ bearerAuth: [] }]
 */
router.post('/:id/confirm', protect, confirmReceiptImport);

module.exports = router;
