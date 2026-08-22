const RecurringExpense = require('../models/RecurringExpense');
const Group = require('../models/Group');
const { AppError } = require('../middleware/errorHandler');

const toMinorUnits = (decimal) => Math.round(Number(decimal) * 100);

// @desc    Create a recurring subscription/bill for a group
// @route   POST /api/groups/:groupId/recurring
// @access  Private
const createRecurringExpense = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { description, amount, category, frequency, nextRunDate, participants, renewalDay } = req.body;

    if (!description || !amount) {
      return next(new AppError('description and amount are required', 400));
    }

    const group = await Group.findById(groupId);
    if (!group) return next(new AppError('Group not found', 404));

    if (group.groupType !== 'FOREVER' && group.groupType !== 'HOUSE') {
      return next(new AppError('Recurring expenses are only available for Forever Groups', 400));
    }

    if (!group.members.some(m => (m._id || m).toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const amountMinor = toMinorUnits(amount);
    const targetParticipants = participants && participants.length > 0
      ? participants
      : group.members;

    const runDate = nextRunDate ? new Date(nextRunDate) : new Date();

    const recurring = await RecurringExpense.create({
      groupId,
      description: description.trim(),
      amountMinor,
      category: category || 'Utilities',
      paidBy: req.user.id,
      participants: targetParticipants,
      frequency: frequency || 'MONTHLY',
      nextRunDate: runDate,
      renewalDay: renewalDay ? Math.min(Math.max(1, Number(renewalDay)), 28) : (group.renewalDay || 1),
      createdBy: req.user.id,
    });

    await recurring.populate('paidBy', 'name email avatar');
    await recurring.populate('participants', 'name email avatar');

    res.status(201).json({ success: true, recurring });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all recurring expenses for a group
// @route   GET /api/groups/:groupId/recurring
// @access  Private
const getGroupRecurringExpenses = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const group = await Group.findById(groupId);
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some(m => (m._id || m).toString() === req.user.id)) {
      return next(new AppError('Access denied', 403));
    }

    const recurringList = await RecurringExpense.find({ groupId, isActive: true })
      .populate('paidBy', 'name email avatar')
      .populate('participants', 'name email avatar')
      .sort({ nextRunDate: 1 });

    res.status(200).json({ success: true, count: recurringList.length, recurring: recurringList });
  } catch (error) {
    next(error);
  }
};

// @desc    Update a recurring expense (description, default amount, category, frequency, nextRunDate)
// @route   PUT /api/groups/:groupId/recurring/:id
// @access  Private
const updateRecurringExpense = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { description, amount, category, frequency, nextRunDate, participants, renewalDay } = req.body;

    const recurring = await RecurringExpense.findById(id);
    if (!recurring) return next(new AppError('Recurring expense not found', 404));

    if (description) recurring.description = description.trim();
    if (amount !== undefined) recurring.amountMinor = toMinorUnits(amount);
    if (category) recurring.category = category;
    if (frequency) recurring.frequency = frequency;
    if (nextRunDate) recurring.nextRunDate = new Date(nextRunDate);
    if (renewalDay) recurring.renewalDay = Math.min(Math.max(1, Number(renewalDay)), 28);
    if (participants && participants.length > 0) recurring.participants = participants;

    await recurring.save();
    await recurring.populate('paidBy', 'name email avatar');
    await recurring.populate('participants', 'name email avatar');

    res.status(200).json({ success: true, recurring });
  } catch (error) {
    next(error);
  }
};

// @desc    Adjust/Override bill amount for a specific month (subject to approval / instant)
// @route   POST /api/groups/:groupId/recurring/:id/override
// @access  Private
const overrideMonthlyBill = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { month, amount, status = 'APPROVED' } = req.body; // month e.g. "2026-07"

    if (!month || amount === undefined) {
      return next(new AppError('month (YYYY-MM) and amount are required', 400));
    }

    const recurring = await RecurringExpense.findById(id);
    if (!recurring) return next(new AppError('Recurring expense not found', 404));

    const amountMinor = toMinorUnits(amount);

    // Check if an override for this month already exists
    const existingIndex = recurring.overrides.findIndex(o => o.month === month);
    if (existingIndex >= 0) {
      recurring.overrides[existingIndex].amountMinor = amountMinor;
      recurring.overrides[existingIndex].status = status;
      recurring.overrides[existingIndex].requestedBy = req.user.id;
    } else {
      recurring.overrides.push({
        month,
        amountMinor,
        status,
        requestedBy: req.user.id,
      });
    }

    await recurring.save();
    await recurring.populate('paidBy', 'name email avatar');
    await recurring.populate('participants', 'name email avatar');

    res.status(200).json({ success: true, recurring });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete/Deactivate a recurring expense
// @route   DELETE /api/groups/:groupId/recurring/:id
// @access  Private
const deleteRecurringExpense = async (req, res, next) => {
  try {
    const { id } = req.params;
    const recurring = await RecurringExpense.findById(id);
    if (!recurring) return next(new AppError('Recurring expense not found', 404));

    recurring.isActive = false;
    await recurring.save();

    res.status(200).json({ success: true, message: 'Recurring expense deactivated' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createRecurringExpense,
  getGroupRecurringExpenses,
  updateRecurringExpense,
  overrideMonthlyBill,
  deleteRecurringExpense,
};
