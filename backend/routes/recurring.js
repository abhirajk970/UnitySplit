const express = require('express');
const router = express.Router({ mergeParams: true });
const { protect } = require('../middleware/authMiddleware');
const {
  createRecurringExpense,
  getGroupRecurringExpenses,
  updateRecurringExpense,
  overrideMonthlyBill,
  deleteRecurringExpense,
} = require('../controllers/recurringController');

router.post('/', protect, createRecurringExpense);
router.get('/', protect, getGroupRecurringExpenses);
router.put('/:id', protect, updateRecurringExpense);
router.post('/:id/override', protect, overrideMonthlyBill);
router.delete('/:id', protect, deleteRecurringExpense);

module.exports = router;
