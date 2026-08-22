const crypto = require('crypto');
const ReceiptImport = require('../models/ReceiptImport');
const Transaction = require('../models/Transaction');
const Group = require('../models/Group');
const { AppError } = require('../middleware/errorHandler');
const { uploadReceipt, generateSignedUploadParams } = require('../services/cloudinaryService');
const { enqueueReceiptJob } = require('../workers/receiptWorker');

const toMinorUnits = (decimal) => Math.round(Number(decimal) * 100);


// ── Upload & Create Draft ─────────────────────────────────────────────────────

// @desc    Upload receipt image/PDF, create ReceiptImport draft, trigger OCR
// @route   POST /api/receipts
// @access  Private
const uploadAndProcess = async (req, res, next) => {
  try {
    const { groupId } = req.body;
    if (!groupId) return next(new AppError('groupId is required', 400));

    const group = await Group.findOne({ _id: groupId, isArchived: false });
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    if (!req.file) return next(new AppError('No file uploaded', 400));

    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'];
    if (!allowed.includes(req.file.mimetype)) {
      return next(new AppError('File type not supported. Use JPEG, PNG, WebP, HEIC, or PDF.', 400));
    }

    if (req.file.size > 10 * 1024 * 1024) {
      return next(new AppError('File size must be under 10 MB', 400));
    }

    // Compute content hash for duplicate detection
    const contentHash = crypto.createHash('sha256').update(req.file.buffer).digest('hex');

    // Check for duplicate in this group
    const duplicate = await ReceiptImport.findOne({ groupId, contentHash, status: { $in: ['REVIEW', 'CONFIRMED'] } });
    if (duplicate) {
      return res.status(200).json({
        success: true,
        duplicate: true,
        message: 'This receipt has already been imported for this group.',
        receiptImport: duplicate,
      });
    }

    // Upload to Cloudinary
    const { url: cloudinaryUrl, publicId: cloudinaryId } = await uploadReceipt(
      req.file.buffer,
      {
        filename: req.file.originalname,
        mimeType: req.file.mimetype,
        groupId,
      },
    );

    // Create PROCESSING draft
    const receiptImport = await ReceiptImport.create({
      groupId,
      uploaderId:       req.user.id,
      status:           'PROCESSING',
      cloudinaryUrl,
      cloudinaryId,
      contentHash,
      originalFilename: req.file.originalname,
      mimeType:         req.file.mimetype,
    });

    res.status(202).json({
      success: true,
      message: 'Receipt uploaded. OCR processing started.',
      receiptImport: {
        _id:    receiptImport._id,
        status: receiptImport.status,
      },
    });

    // Enqueue to BullMQ (falls back to inline async if Redis not available)
    await enqueueReceiptJob(
      receiptImport._id.toString(),
      cloudinaryUrl,
      req.app.locals.io, // Socket.IO for receipt-ready event
    );
  } catch (error) {
    next(error);
  }
};


/**
 * Asynchronous OCR processing. Updates ReceiptImport status on completion.
 * In Phase 4 this will be handled by a BullMQ worker queue with retry logic.
 */
async function processReceiptAsync(receiptImportId, cloudinaryUrl) {
  try {
    const extracted = await processReceiptFromUrl(cloudinaryUrl);

    await ReceiptImport.findByIdAndUpdate(receiptImportId, {
      status:            'REVIEW',
      merchant:          extracted.merchant,
      receiptDate:       extracted.receiptDate,
      currency:          extracted.currency,
      subtotalMinor:     extracted.subtotalMinor,
      taxMinor:          extracted.taxMinor,
      discountMinor:     extracted.discountMinor,
      totalMinor:        extracted.totalMinor,
      confidence:        extracted.confidence,
      extractionWarnings: extracted.extractionWarnings,
      items:             extracted.items,
      rawMindeeResponse: extracted.rawMindeeResponse,
    });

    console.log(`✅ Receipt ${receiptImportId} processed. Status: REVIEW`);
  } catch (error) {
    console.error(`❌ Receipt ${receiptImportId} processing failed:`, error.message);
    await ReceiptImport.findByIdAndUpdate(receiptImportId, {
      status:       'FAILED',
      errorMessage: error.message,
    });
  }
}

// @desc    Get receipt import status (poll until REVIEW)
// @route   GET /api/receipts/:id
// @access  Private
const getReceiptImport = async (req, res, next) => {
  try {
    const receipt = await ReceiptImport.findById(req.params.id)
      .populate('uploaderId', 'name email avatar')
      .populate('generatedExpenseIds');

    if (!receipt) return next(new AppError('Receipt import not found', 404));

    const group = await Group.findById(receipt.groupId);
    if (!group?.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied', 403));
    }

    res.status(200).json({ success: true, receiptImport: receipt });
  } catch (error) {
    next(error);
  }
};

// @desc    Confirm receipt with user corrections → create expense(s)
// @route   POST /api/receipts/:id/confirm
// @access  Private
const confirmReceiptImport = async (req, res, next) => {
  try {
    const receipt = await ReceiptImport.findById(req.params.id);
    if (!receipt) return next(new AppError('Receipt import not found', 404));

    if (receipt.status !== 'REVIEW') {
      return next(new AppError(`Receipt is in status ${receipt.status}. Must be REVIEW to confirm.`, 400));
    }

    const group = await Group.findOne({ _id: receipt.groupId, isArchived: false });
    if (!group?.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied', 403));
    }

    const {
      splitMode = 'ONE_EXPENSE',   // 'ONE_EXPENSE' | 'ITEM_SPLIT'
      // For ONE_EXPENSE mode:
      description,
      totalMinor:  confirmedTotalMinor,
      participants = [],
      // For ITEM_SPLIT mode:
      items = [],
      // Corrections to record
      corrections = {},
    } = req.body;

    if (!confirmedTotalMinor || confirmedTotalMinor < 1) {
      return next(new AppError('Confirmed total amount is required', 400));
    }

    const createdExpenseIds = [];

    if (splitMode === 'ONE_EXPENSE') {
      // Create a single equal-split expense from the total
      if (!participants || participants.length === 0) {
        return next(new AppError('At least one participant is required', 400));
      }

      const n = participants.length;
      const base = Math.floor(confirmedTotalMinor / n);
      const rem  = confirmedTotalMinor - base * n;

      const splits = participants.map((userId, idx) => ({
        user:        userId,
        amountMinor: base + (idx < rem ? 1 : 0),
        status:      'APPROVED',
      }));

      const expense = await Transaction.create({
        description:    description || receipt.merchant || 'Receipt import',
        amountMinor:    confirmedTotalMinor,
        category:       'Other',
        splitType:      'EQUAL',
        group:          receipt.groupId,
        paidBy:         req.user.id,
        splits,
        receiptImportId: receipt._id,
      });

      createdExpenseIds.push(expense._id);
      await Group.findByIdAndUpdate(receipt.groupId, { $inc: { ledgerVersion: 1 } });

    } else if (splitMode === 'ITEM_SPLIT') {
      // Create one expense per item, split among assignees
      for (const item of items) {
        if (!item.amountMinor || !item.assignedTo || item.assignedTo.length === 0) continue;

        const n = item.assignedTo.length;
        const base = Math.floor(item.amountMinor / n);
        const rem  = item.amountMinor - base * n;

        const splits = item.assignedTo.map((userId, idx) => ({
          user:        userId,
          amountMinor: base + (idx < rem ? 1 : 0),
          status:      'APPROVED',
        }));

        const expense = await Transaction.create({
          description:    item.description,
          amountMinor:    item.amountMinor,
          category:       'Food',
          splitType:      'EQUAL',
          group:          receipt.groupId,
          paidBy:         req.user.id,
          splits,
          receiptImportId: receipt._id,
        });

        createdExpenseIds.push(expense._id);
      }
      await Group.findByIdAndUpdate(receipt.groupId, { $inc: { ledgerVersion: 1 } });

    } else {
      return next(new AppError('splitMode must be ONE_EXPENSE or ITEM_SPLIT', 400));
    }

    // Mark as confirmed
    await ReceiptImport.findByIdAndUpdate(receipt._id, {
      status:              'CONFIRMED',
      userCorrections:     corrections,
      generatedExpenseIds: createdExpenseIds,
    });

    res.status(201).json({
      success: true,
      message:             `${createdExpenseIds.length} expense(s) created from receipt.`,
      generatedExpenseIds: createdExpenseIds,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    List receipt imports for a group
// @route   GET /api/groups/:groupId/receipts
// @access  Private
const getGroupReceipts = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.groupId);
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied', 403));
    }

    const receipts = await ReceiptImport.find({ groupId: req.params.groupId })
      .select('-rawMindeeResponse') // exclude large raw response from list view
      .populate('uploaderId', 'name email avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: receipts.length, receipts });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a signed upload URL for direct browser → Cloudinary upload
// @route   GET /api/receipts/upload-params?groupId=...
// @access  Private
const getUploadParams = async (req, res, next) => {
  try {
    const { groupId } = req.query;
    if (!groupId) return next(new AppError('groupId is required', 400));

    const group = await Group.findById(groupId);
    if (!group?.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied', 403));
    }

    const params = generateSignedUploadParams(groupId);
    res.status(200).json({ success: true, ...params });
  } catch (error) {
    next(error);
  }
};

// @desc    Create a mock pre-parsed receipt import draft for demo testing
// @route   POST /api/receipts/demo-upload
// @access  Private
const demoUploadAndProcess = async (req, res, next) => {
  try {
    const { groupId, receiptId } = req.body;
    if (!groupId || !receiptId) {
      return next(new AppError('groupId and receiptId are required', 400));
    }

    const group = await Group.findOne({ _id: groupId, isArchived: false });
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied', 403));
    }

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // cleanup in 24 hours
    let data = {};

    if (receiptId === 'starbucks') {
      data = {
        merchant: 'Starbucks Cafe ☕',
        totalMinor: 45000,
        subtotalMinor: 38136,
        taxMinor: 6864,
        items: [
          { description: 'Iced Caramel Macchiato', quantity: 1, amountMinor: 22000 },
          { description: 'Blueberry Muffin', quantity: 1, amountMinor: 23000 },
        ],
        cloudinaryUrl: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=500',
      };
    } else if (receiptId === 'decathlon') {
      data = {
        merchant: 'Decathlon Sports 🎒',
        totalMinor: 249900,
        subtotalMinor: 211780,
        taxMinor: 38120,
        items: [
          { description: 'Hiking Backpack 30L', quantity: 1, amountMinor: 180000 },
          { description: 'Water Bottle 1L', quantity: 1, amountMinor: 69900 },
        ],
        cloudinaryUrl: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=500',
      };
    } else {
      // burger
      data = {
        merchant: 'Burger Joint 🍔',
        totalMinor: 85000,
        subtotalMinor: 72034,
        taxMinor: 12966,
        items: [
          { description: 'Double Cheese Burger Combo', quantity: 2, amountMinor: 70000 },
          { description: 'Onion Rings Large', quantity: 1, amountMinor: 15000 },
        ],
        cloudinaryUrl: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=500',
      };
    }

    const receiptImport = await ReceiptImport.create({
      groupId,
      uploaderId:       req.user.id,
      status:           'REVIEW',
      cloudinaryUrl:    data.cloudinaryUrl,
      originalFilename: `${receiptId}_receipt.jpg`,
      mimeType:         'image/jpeg',
      merchant:         data.merchant,
      receiptDate:      new Date(),
      currency:         'INR',
      subtotalMinor:     data.subtotalMinor,
      taxMinor:          data.taxMinor,
      totalMinor:        data.totalMinor,
      confidence:        'HIGH',
      items:             data.items,
      expiresAt, // ensure TTL cleanup
    });

    res.status(201).json({
      success: true,
      message: 'Demo receipt generated',
      receiptImport: {
        _id:    receiptImport._id,
        status: receiptImport.status,
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadAndProcess,
  getReceiptImport,
  confirmReceiptImport,
  getGroupReceipts,
  getUploadParams,
  demoUploadAndProcess,
};
