const Payment = require('../models/Payment');
const Group = require('../models/Group');
const User = require('../models/User');
const QRCode = require('qrcode');
const { AppError } = require('../middleware/errorHandler');
const { createPaymentEntries } = require('../services/ledgerService');

const toMinorUnits = (decimal) => Math.round(Number(decimal) * 100);

// @desc    Propose a payment from caller to another group member
// @route   POST /api/payments
// @access  Private
const proposePayment = async (req, res, next) => {
  try {
    const { groupId, toUserId, amount, note } = req.body;

    if (!groupId || !toUserId || !amount) {
      return next(new AppError('groupId, toUserId, and amount are required', 400));
    }

    const group = await Group.findOne({ _id: groupId, isArchived: false });
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }
    if (!group.members.some((m) => m.toString() === toUserId)) {
      return next(new AppError('Recipient is not a member of this group', 400));
    }
    if (toUserId === req.user.id) {
      return next(new AppError('Cannot propose a payment to yourself', 400));
    }

    const amountMinor = toMinorUnits(amount);
    if (amountMinor < 1) return next(new AppError('Amount must be at least 0.01', 400));

    // Idempotency — check header
    const idempotencyKey = req.headers['idempotency-key'];
    if (idempotencyKey) {
      const existing = await Payment.findOne({ idempotencyKey });
      if (existing) {
        return res.status(200).json({ success: true, payment: existing, idempotent: true });
      }
    }

    const payment = await Payment.create({
      groupId,
      fromUserId: req.user.id,
      toUserId,
      amountMinor,
      note: note || '',
      idempotencyKey: idempotencyKey || null,
    });

    await payment.populate('fromUserId', 'name email avatar');
    await payment.populate('toUserId', 'name email avatar');

    res.status(201).json({ success: true, payment });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirm a proposed payment (recipient confirms they received it)
// @route   PUT /api/payments/:id/confirm
// @access  Private
const confirmPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return next(new AppError('Payment not found', 404));

    // Only the recipient can confirm
    if (payment.toUserId.toString() !== req.user.id) {
      return next(new AppError('Only the recipient can confirm this payment', 403));
    }
    if (payment.status !== 'PROPOSED') {
      return next(new AppError(`Payment is already ${payment.status.toLowerCase()}`, 400));
    }

    payment.status = 'CONFIRMED';
    payment.confirmedAt = new Date();

    // Use a session for atomicity: save payment + create ledger entries together
    const session = await Payment.startSession();
    try {
      await session.withTransaction(async () => {
        await payment.save({ session });
        await createPaymentEntries(session, payment);
      });
    } finally {
      await session.endSession();
    }

    await payment.populate('fromUserId', 'name email avatar');
    await payment.populate('toUserId', 'name email avatar');

    res.status(200).json({ success: true, payment });
  } catch (error) {
    next(error);
  }
};

// @desc    Reject a proposed payment
// @route   PUT /api/payments/:id/reject
// @access  Private
const rejectPayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) return next(new AppError('Payment not found', 404));

    if (payment.toUserId.toString() !== req.user.id) {
      return next(new AppError('Only the recipient can reject this payment', 403));
    }
    if (payment.status !== 'PROPOSED') {
      return next(new AppError(`Payment is already ${payment.status.toLowerCase()}`, 400));
    }

    payment.status = 'REJECTED';
    payment.rejectedAt = new Date();
    await payment.save();

    res.status(200).json({ success: true, payment });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all payments for a group
// @route   GET /api/groups/:groupId/payments
// @access  Private
const getGroupPayments = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.groupId);
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit) || 20), 50);
    const skip  = (page - 1) * limit;

    const query = { groupId: req.params.groupId };
    if (req.query.status && ['PROPOSED', 'CONFIRMED', 'REJECTED'].includes(req.query.status)) {
      query.status = req.query.status;
    }

    const [payments, total] = await Promise.all([
      Payment.find(query)
        .populate('fromUserId', 'name email avatar')
        .populate('toUserId', 'name email avatar')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Payment.countDocuments(query),
    ]);

    res.status(200).json({ success: true, total, page, pages: Math.ceil(total / limit), payments });
  } catch (error) {
    next(error);
  }
};

// @desc    Generate a native UPI deep-link URI and dynamic QR code
// @route   GET /api/payments/upi-payload
// @access  Private
const getUpiPaymentPayload = async (req, res, next) => {
  try {
    const { toUserId, amount, note } = req.query;
    if (!toUserId || !amount) {
      return next(new AppError('toUserId and amount parameters are required', 400));
    }

    const recipient = await User.findById(toUserId);
    if (!recipient) return next(new AppError('Recipient user not found', 404));

    const upiId = recipient.upiId || `${recipient.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@okaxis`;
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      return next(new AppError('Invalid payment amount', 400));
    }

    const formattedAmount = amountNum.toFixed(2);
    const paymentNote = note || `UnitySplit Payment to ${recipient.name}`;

    // Standardized UPI URI Protocol (supported by GPay, PhonePe, Paytm, BHIM)
    const upiUri = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(recipient.name)}&am=${formattedAmount}&cu=INR&tn=${encodeURIComponent(paymentNote)}`;

    // Generate dynamic QR Code Data URL
    const qrDataUrl = await QRCode.toDataURL(upiUri, {
      margin: 2,
      width: 280,
      color: {
        dark: '#0c0f1a',
        light: '#ffffff'
      }
    });

    res.status(200).json({
      success: true,
      upiUri,
      qrDataUrl,
      upiId,
      recipientName: recipient.name,
      amountDecimal: formattedAmount
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { proposePayment, confirmPayment, rejectPayment, getGroupPayments, getUpiPaymentPayload };
