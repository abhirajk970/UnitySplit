const mongoose = require('mongoose');

/**
 * Tracks the lifecycle of a receipt import: from upload → OCR processing → user review → confirmed expense(s).
 *
 * The original file is stored in Cloudinary. The raw Mindee API response is preserved for audit.
 * All monetary fields are in integer minor units.
 *
 * CRITICAL: No financial record is ever created from OCR output without explicit user confirmation.
 */
const receiptImportSchema = new mongoose.Schema({
  groupId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Group',
    required: true,
  },
  uploaderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  status: {
    type: String,
    enum: ['UPLOADING', 'PROCESSING', 'REVIEW', 'CONFIRMED', 'FAILED'],
    default: 'UPLOADING',
  },

  // Cloudinary storage
  cloudinaryUrl:    { type: String, default: null },
  cloudinaryId:     { type: String, default: null }, // public_id for deletion
  contentHash:      { type: String, default: null }, // SHA-256 for duplicate detection
  originalFilename: { type: String, default: null },
  mimeType:         { type: String, default: null },

  // Raw Mindee API response (preserved for audit)
  rawMindeeResponse: { type: mongoose.Schema.Types.Mixed, default: null },

  // Extracted fields (post-Mindee parsing)
  merchant:     { type: String, default: null },
  receiptDate:  { type: Date,   default: null },
  currency:     { type: String, default: 'INR' },

  // All amounts in minor units
  subtotalMinor:  { type: Number, default: null },
  taxMinor:       { type: Number, default: null },
  discountMinor:  { type: Number, default: null },
  totalMinor:     { type: Number, default: null },

  // Overall confidence: 'HIGH' | 'MEDIUM' | 'LOW'
  confidence: {
    type: String,
    enum: ['HIGH', 'MEDIUM', 'LOW'],
    default: 'LOW',
  },

  // Per-field confidence and warnings
  extractionWarnings: [{ type: String }],

  // What the user changed from the OCR output before confirming
  userCorrections: { type: mongoose.Schema.Types.Mixed, default: null },

  // Line items extracted from the receipt
  items: [{
    description:  { type: String, required: true },
    amountMinor:  { type: Number, required: true },
    confidence:   { type: String, enum: ['HIGH', 'MEDIUM', 'LOW'], default: 'LOW' },
    // Which group members this item is assigned to
    assignedTo:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  }],

  // IDs of expenses created from this receipt (after confirmation)
  generatedExpenseIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' }],

  // Error details if FAILED
  errorMessage: { type: String, default: null },
  expiresAt: {
    type:    Date,
    default: null,
    index:   { expireAfterSeconds: 0 },
  },
}, { timestamps: true });

receiptImportSchema.index({ groupId: 1, status: 1, createdAt: -1 });
receiptImportSchema.index({ uploaderId: 1 });
receiptImportSchema.index({ contentHash: 1 }); // for duplicate detection

module.exports = mongoose.model('ReceiptImport', receiptImportSchema);
