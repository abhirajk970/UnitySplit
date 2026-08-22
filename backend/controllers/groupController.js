const Group = require('../models/Group');
const Transaction = require('../models/Transaction');
const Settlement = require('../models/Settlement');
const User = require('../models/User');
const { minimizeCashFlow } = require('../utils/solver');
const { AppError } = require('../middleware/errorHandler');
const { nanoid } = require('nanoid');
const { convertCurrency } = require('../services/currencyService');

// ── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Convert a decimal currency amount (e.g. 100.50) to integer minor units (10050).
 * Rounds half-up to avoid floating-point drift.
 */
const toMinorUnits = (decimal) => Math.round(Number(decimal) * 100);

/**
 * Assert all userIds exist in the database. Throws AppError if any are missing.
 */
async function assertUsersExist(userIds) {
  const unique = [...new Set(userIds.map(String))];
  const found = await User.find({ _id: { $in: unique } }).select('_id');
  if (found.length !== unique.length) {
    throw new AppError('One or more referenced users do not exist', 400);
  }
}

/**
 * Assert all userIds are members of the given group.
 */
function assertGroupMembers(group, userIds, label = 'user') {
  const memberSet = new Set(group.members.map((m) => m.toString()));
  for (const id of userIds) {
    if (!memberSet.has(id.toString())) {
      throw new AppError(`${label} ${id} is not a member of this group`, 400);
    }
  }
}

// ── Controllers ───────────────────────────────────────────────────────────────

// @desc    Create a new group
// @route   POST /api/groups
// @access  Private
const createGroup = async (req, res, next) => {
  try {
    const { name, members, description, emoji, currency, groupType, renewalDay } = req.body;

    // Ensure creator is always included
    const rawMembers = Array.isArray(members) ? members : [];
    const allMemberIds = [...new Set([...rawMembers.map(String), req.user.id])];

    // Validate all provided member IDs exist
    if (rawMembers.length > 0) {
      await assertUsersExist(allMemberIds);
    }

    const inviteCode = nanoid(8);

    const isForever = groupType === 'FOREVER' || groupType === 'HOUSE';
    const finalGroupType = isForever ? 'FOREVER' : 'ONE_TIME';

    const group = await Group.create({
      name,
      description,
      emoji: emoji || (isForever ? '♾️' : '🏖'),
      currency,
      groupType: finalGroupType,
      renewalDay: renewalDay ? Math.min(Math.max(1, Number(renewalDay)), 28) : 1,
      members: allMemberIds,
      createdBy: req.user.id,
      inviteCode,
    });

    await group.populate('members', 'name email avatar');

    res.status(201).json({ success: true, group });
  } catch (error) {
    next(error);
  }
};

// @desc    Update group settings (name, description, emoji, groupType, renewalDay)
// @route   PUT /api/groups/:id
// @access  Private
const updateGroup = async (req, res, next) => {
  try {
    const { name, description, emoji, groupType, renewalDay, currency } = req.body;
    const group = await Group.findOne({ _id: req.params.id, isArchived: false });

    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => (m._id || m).toString() === req.user.id)) {
      return next(new AppError('Access denied', 403));
    }

    if (name) group.name = name.trim();
    if (description !== undefined) group.description = description.trim();
    if (emoji) group.emoji = emoji;
    if (groupType) group.groupType = groupType;
    if (renewalDay) group.renewalDay = Math.min(Math.max(1, Number(renewalDay)), 28);
    if (currency) group.currency = currency;

    await group.save();
    await group.populate('members', 'name email avatar');

    res.status(200).json({ success: true, group });
  } catch (error) {
    next(error);
  }
};

// @desc    Get user's active (non-archived) groups
// @route   GET /api/groups?page=1&limit=20
// @access  Private
const getGroups = async (req, res, next) => {
  try {
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit) || 20), 50);
    const skip  = (page - 1) * limit;

    const query = { members: req.user.id, isArchived: false };

    const [groups, total] = await Promise.all([
      Group.find(query)
        .populate('members', 'name email avatar')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit),
      Group.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      total,
      page,
      pages: Math.ceil(total / limit),
      groups,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single group and its expenses (with optional month filtering)
// @route   GET /api/groups/:id?month=2026-07
// @access  Private
const getGroupById = async (req, res, next) => {
  try {
    const group = await Group.findOne({ _id: req.params.id, isArchived: false })
      .populate('members', 'name email avatar');

    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m._id.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    // Back-fill invite code for legacy groups
    if (!group.inviteCode) {
      group.inviteCode = nanoid(8);
      await group.save();
    }

    const monthFilter = req.query.month;
    let txQuery = { group: req.params.id };

    if (monthFilter && monthFilter.match(/^\d{4}-\d{2}$/)) {
      const [year, month] = monthFilter.split('-').map(Number);
      const startDate = new Date(year, month - 1, 1);
      const endDate   = new Date(year, month, 0, 23, 59, 59, 999);
      txQuery.$or = [
        { expenseDate: { $gte: startDate, $lte: endDate } },
        { expenseDate: null, createdAt: { $gte: startDate, $lte: endDate } }
      ];
    }

    const allTxDates = await Transaction.find({ group: req.params.id }).select('expenseDate createdAt');
    const availableMonthsSet = new Set();
    allTxDates.forEach(t => {
      const d = new Date(t.expenseDate || t.createdAt);
      const mStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      availableMonthsSet.add(mStr);
    });

    const now = new Date();
    const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    availableMonthsSet.add(currentMonthStr);

    const availableMonths = Array.from(availableMonthsSet).sort().reverse();

    const transactions = await Transaction.find(txQuery)
      .populate('paidBy', 'name email avatar')
      .populate('splits.user', 'name email avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      group,
      transactions,
      availableMonths,
      selectedMonth: monthFilter || currentMonthStr,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Soft-delete (archive) a group — creator only
// @route   DELETE /api/groups/:id
// @access  Private
const deleteGroup = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return next(new AppError('Group not found', 404));

    if (group.createdBy.toString() !== req.user.id) {
      return next(new AppError('Only the group creator can delete this group', 403));
    }

    group.isArchived = true;
    await group.save();

    res.status(200).json({ success: true, message: 'Group archived successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Add expense to a group
// @route   POST /api/groups/:id/expenses
// @access  Private
const addGroupExpense = async (req, res, next) => {
  try {
    const group = await Group.findOne({ _id: req.params.id, isArchived: false });
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const {
      description,
      amount,          // decimal input from client (e.g. 100.50)
      paidBy,
      participants,
      splits: rawSplits,
      splitType = 'EQUAL',
      category = 'Other',
      currency = 'INR',
      expenseDate,
    } = req.body;

    let inputMinor = toMinorUnits(amount);
    if (inputMinor < 1) {
      return next(new AppError('Amount must be at least 0.01', 400));
    }

    // Convert foreign currency to base currency (INR) if needed
    const { convertedMinor: totalMinor, exchangeRate } = await convertCurrency(inputMinor, currency, 'INR');

    // Validate paidBy
    const payerId = paidBy || req.user.id;
    assertGroupMembers(group, [payerId], 'Payer');

    let splits = [];

    if (splitType === 'EQUAL') {
      if (!participants || participants.length === 0) {
        return next(new AppError('Participants are required for EQUAL splits', 400));
      }
      // Remove duplicates
      const uniqueParticipants = [...new Set(participants.map(String))];
      assertGroupMembers(group, uniqueParticipants, 'Participant');
      await assertUsersExist(uniqueParticipants);

      const n = uniqueParticipants.length;
      const baseShare = Math.floor(totalMinor / n);
      const remainder = totalMinor - baseShare * n;

      splits = uniqueParticipants.map((userId, idx) => ({
        user: userId,
        // Distribute remainder 1 paise at a time to the first `remainder` participants
        amountMinor: baseShare + (idx < remainder ? 1 : 0),
        status: 'APPROVED',
      }));
    } else if (splitType === 'EXACT') {
      if (!rawSplits || rawSplits.length === 0) {
        return next(new AppError('splits array is required for EXACT split type', 400));
      }
      const uniqueUserIds = [...new Set(rawSplits.map((s) => String(s.userId)))];
      assertGroupMembers(group, uniqueUserIds, 'Participant');
      await assertUsersExist(uniqueUserIds);

      const splitTotals = rawSplits.map((s) => toMinorUnits(s.amount));
      const splitSum = splitTotals.reduce((a, b) => a + b, 0);

      if (splitSum !== totalMinor) {
        return next(new AppError(
          `EXACT splits must sum to ${totalMinor} minor units (₹${(totalMinor / 100).toFixed(2)}). Got ${splitSum}.`,
          400,
        ));
      }

      splits = rawSplits.map((s, idx) => ({
        user: s.userId,
        amountMinor: splitTotals[idx],
        status: 'APPROVED',
      }));
    } else if (splitType === 'PERCENTAGE') {
      if (!rawSplits || rawSplits.length === 0) {
        return next(new AppError('splits array is required for PERCENTAGE split type', 400));
      }
      const uniqueUserIds = [...new Set(rawSplits.map((s) => String(s.userId)))];
      assertGroupMembers(group, uniqueUserIds, 'Participant');
      await assertUsersExist(uniqueUserIds);

      const totalPct = rawSplits.reduce((sum, s) => sum + Number(s.percentage), 0);
      if (Math.abs(totalPct - 100) > 0.001) {
        return next(new AppError(`Percentages must sum to 100. Got ${totalPct}`, 400));
      }

      // Calculate shares in minor units and correct rounding error on the last entry
      let allocated = 0;
      splits = rawSplits.map((s, idx) => {
        let shareMinor;
        if (idx === rawSplits.length - 1) {
          // Last participant gets the remainder to ensure exact total
          shareMinor = totalMinor - allocated;
        } else {
          shareMinor = Math.round((Number(s.percentage) / 100) * totalMinor);
          allocated += shareMinor;
        }
        return {
          user: s.userId,
          amountMinor: shareMinor,
          percentage: Number(s.percentage),
          status: 'APPROVED',
        };
      });
    }

    const transaction = await Transaction.create({
      description,
      amountMinor: totalMinor,
      currency,
      exchangeRate,
      category,
      splitType,
      group: req.params.id,
      paidBy: payerId,
      splits,
      expenseDate: expenseDate ? new Date(expenseDate) : null,
    });

    // Bump ledger version
    await Group.findByIdAndUpdate(req.params.id, { $inc: { ledgerVersion: 1 } });

    await transaction.populate('paidBy', 'name email avatar');
    await transaction.populate('splits.user', 'name email avatar');

    res.status(201).json({ success: true, transaction });
  } catch (error) {
    next(error);
  }
};

// @desc    Update an expense (description, amount, category)
// @route   PUT /api/groups/:id/expenses/:expenseId
// @access  Private
const updateExpense = async (req, res, next) => {
  try {
    const group = await Group.findOne({ _id: req.params.id, isArchived: false });
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const transaction = await Transaction.findOne({
      _id: req.params.expenseId,
      group: req.params.id,
    });

    if (!transaction) return next(new AppError('Expense not found', 404));

    if (transaction.paidBy.toString() !== req.user.id) {
      return next(new AppError('Only the person who paid can edit this expense', 403));
    }

    const { description, amount, category, expenseDate } = req.body;

    if (description !== undefined) transaction.description = description;
    if (category !== undefined)     transaction.category = category;
    if (expenseDate !== undefined)  transaction.expenseDate = expenseDate ? new Date(expenseDate) : null;

    if (amount !== undefined) {
      const newMinor = toMinorUnits(amount);
      if (newMinor !== transaction.amountMinor) {
        transaction.amountMinor = newMinor;
        // Recalculate EQUAL splits with correct integer arithmetic
        if (transaction.splitType === 'EQUAL') {
          const n = transaction.splits.length;
          const base = Math.floor(newMinor / n);
          const rem  = newMinor - base * n;
          transaction.splits.forEach((s, idx) => {
            s.amountMinor = base + (idx < rem ? 1 : 0);
          });
        }
        // Bump ledger version for amount changes
        await Group.findByIdAndUpdate(req.params.id, { $inc: { ledgerVersion: 1 } });
      }
    }

    await transaction.save();
    await transaction.populate('paidBy', 'name email avatar');
    await transaction.populate('splits.user', 'name email avatar');

    res.status(200).json({ success: true, transaction });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete an expense
// @route   DELETE /api/groups/:id/expenses/:expenseId
// @access  Private
const deleteExpense = async (req, res, next) => {
  try {
    const group = await Group.findOne({ _id: req.params.id, isArchived: false });
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const transaction = await Transaction.findOne({
      _id: req.params.expenseId,
      group: req.params.id,
    });

    if (!transaction) return next(new AppError('Expense not found', 404));

    const isCreator = group.createdBy.toString() === req.user.id;
    const isPayer   = transaction.paidBy.toString() === req.user.id;

    if (!isCreator && !isPayer) {
      return next(new AppError('Only the payer or group creator can delete this expense', 403));
    }

    await transaction.deleteOne();

    // Bump ledger version
    await Group.findByIdAndUpdate(req.params.id, { $inc: { ledgerVersion: 1 } });

    res.status(200).json({ success: true, message: 'Expense deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// @desc    Get settlement plan using Min Cash Flow (accounting for real settlements)
// @route   GET /api/groups/:id/settle
// @access  Private
const getGroupSettlement = async (req, res, next) => {
  try {
    // ── Authorization: caller must be a group member ──────────────────────
    const group = await Group.findOne({ _id: req.params.id, isArchived: false });
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    // ── Build debt graph from expenses ────────────────────────────────────
    const transactions = await Transaction.find({ group: req.params.id });
    const edges = [];

    for (const t of transactions) {
      for (const split of t.splits) {
        if (split.status === 'APPROVED' && split.user.toString() !== t.paidBy.toString()) {
          edges.push({
            from: split.user.toString(),
            to:   t.paidBy.toString(),
            amountMinor: split.amountMinor,
          });
        }
      }
    }

    // ── Subtract real-world settlements from the debt graph ───────────────
    // A settlement of X minor units from A→B cancels X minor units of debt A owes B.
    const settlements = await Settlement.find({ group: req.params.id });
    for (const s of settlements) {
      // Treat a settlement as a "negative debt": B no longer owes A that amount
      edges.push({
        from: s.toUser.toString(),   // creditor (who was owed)
        to:   s.fromUser.toString(), // debtor   (who paid)
        amountMinor: s.amountMinor,
      });
    }

    const settlement = minimizeCashFlow(edges);

    res.status(200).json({
      success: true,
      ledgerVersion: group.ledgerVersion,
      settlement,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Join a group via invite code
// @route   POST /api/groups/join
// @access  Private
const joinGroupViaCode = async (req, res, next) => {
  try {
    const { inviteCode } = req.body;

    if (!inviteCode) {
      return next(new AppError('Please provide an invite code', 400));
    }

    const group = await Group.findOne({ inviteCode, isArchived: false });
    if (!group) return next(new AppError('Invalid invite code or group not found', 404));

    if (group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('You are already a member of this group', 400));
    }

    group.members.push(req.user.id);
    await group.save();
    await group.populate('members', 'name email avatar');

    res.status(200).json({ success: true, group });
  } catch (error) {
    next(error);
  }
};

module.exports = {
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
};
