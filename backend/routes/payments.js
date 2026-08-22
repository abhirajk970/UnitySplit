const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  proposePayment,
  confirmPayment,
  rejectPayment,
  getUpiPaymentPayload,
} = require('../controllers/paymentController');

router.get('/upi-payload', protect, getUpiPaymentPayload);

/**
 * @openapi
 * /api/payments:
 *   post:
 *     summary: Propose a payment to another group member
 *     tags: [Payments]
 *     security: [{ bearerAuth: [] }]
 */
router.post('/', protect, proposePayment);

/**
 * @openapi
 * /api/payments/{id}/confirm:
 *   put:
 *     summary: Confirm a proposed payment (recipient only)
 *     tags: [Payments]
 *     security: [{ bearerAuth: [] }]
 */
router.put('/:id/confirm', protect, confirmPayment);

/**
 * @openapi
 * /api/payments/{id}/reject:
 *   put:
 *     summary: Reject a proposed payment (recipient only)
 *     tags: [Payments]
 *     security: [{ bearerAuth: [] }]
 */
router.put('/:id/reject', protect, rejectPayment);

module.exports = router;
