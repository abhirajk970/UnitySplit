const express = require('express');
const router = express.Router();
const { getGroupReceipts } = require('../controllers/receiptController');
const {
  createGroup,
  updateGroup,
  getGroups,
  getGroupById,
  deleteGroup,
  addGroupExpense,
  updateExpense,
  deleteExpense,
  getGroupSettlement,
  joinGroupViaCode,
} = require('../controllers/groupController');
const { getGroupPayments } = require('../controllers/paymentController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const {
  createGroupValidators,
  addExpenseValidators,
  updateExpenseValidators,
} = require('../validators/groupValidators');

/**
 * @openapi
 * /api/groups:
 *   post:
 *     summary: Create a new group
 *     tags: [Groups]
 *     security: [{ bearerAuth: [] }]
 *   get:
 *     summary: Get all groups for the current user
 *     tags: [Groups]
 *     security: [{ bearerAuth: [] }]
 */
router.route('/')
  .post(protect, createGroupValidators, validate, createGroup)
  .get(protect, getGroups);

// Must come before /:id to avoid route conflicts
router.post('/join', protect, joinGroupViaCode);

/**
 * @openapi
 * /api/groups/{id}:
 *   get:
 *     summary: Get a group with its expenses
 *     tags: [Groups]
 *     security: [{ bearerAuth: [] }]
 *   delete:
 *     summary: Archive a group (creator only)
 *     tags: [Groups]
 *     security: [{ bearerAuth: [] }]
 */
router.route('/:id')
  .get(protect, getGroupById)
  .put(protect, updateGroup)
  .delete(protect, deleteGroup);

// Expenses
router.route('/:id/expenses')
  .post(protect, addExpenseValidators, validate, addGroupExpense);

router.route('/:id/expenses/:expenseId')
  .put(protect, updateExpenseValidators, validate, updateExpense)
  .delete(protect, deleteExpense);

// Settlement plan (Min Cash Flow calculation accounting for real payments)
router.get('/:id/settle', protect, getGroupSettlement);

// Versioned settlement plans (snapshots)
router.use('/:id/settlement-plans', require('./settlementPlans'));

// Payments for a group
router.get('/:groupId/payments', protect, getGroupPayments);

// Receipt imports for a group
router.get('/:groupId/receipts', protect, getGroupReceipts);

// Chat messages (cursor-paginated + HTTP POST fallback)
const { getGroupMessages, postGroupMessage, markMessagesRead } = require('../controllers/messageController');
router.get('/:groupId/messages', protect, getGroupMessages);
router.post('/:groupId/messages', protect, postGroupMessage);
router.put('/:groupId/messages/read', protect, markMessagesRead);

// Recurring Subscriptions & PDF/CSV Audit Exports
router.use('/:groupId/recurring', require('./recurring'));
router.use('/:groupId', require('./exportRoutes'));

module.exports = router;


