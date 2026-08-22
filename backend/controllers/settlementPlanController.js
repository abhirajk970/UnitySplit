const SettlementPlan = require('../models/SettlementPlan');
const Group = require('../models/Group');
const { AppError } = require('../middleware/errorHandler');
const { createSettlementPlan } = require('../services/ledgerService');

// @desc    Create a named settlement plan snapshot for a group
// @route   POST /api/groups/:id/settlement-plans
// @access  Private
const createPlan = async (req, res, next) => {
  try {
    const group = await Group.findOne({ _id: req.params.id, isArchived: false });
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const { name } = req.body;
    if (!name || !name.trim()) {
      return next(new AppError('Plan name is required', 400));
    }

    const plan = await createSettlementPlan(req.params.id, name.trim(), req.user.id);

    await plan.populate('createdBy', 'name email avatar');
    await plan.populate('edges.from', 'name email avatar');
    await plan.populate('edges.to', 'name email avatar');

    res.status(201).json({ success: true, plan });
  } catch (error) {
    next(error);
  }
};

// @desc    List all settlement plans for a group
// @route   GET /api/groups/:id/settlement-plans
// @access  Private
const listPlans = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const plans = await SettlementPlan.find({ groupId: req.params.id })
      .populate('createdBy', 'name email avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: plans.length, plans });
  } catch (error) {
    next(error);
  }
};

// @desc    Get a specific settlement plan
// @route   GET /api/groups/:id/settlement-plans/:planId
// @access  Private
const getPlan = async (req, res, next) => {
  try {
    const group = await Group.findById(req.params.id);
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some((m) => m.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const plan = await SettlementPlan.findOne({
      _id: req.params.planId,
      groupId: req.params.id,
    })
      .populate('createdBy', 'name email avatar')
      .populate('edges.from', 'name email avatar')
      .populate('edges.to', 'name email avatar');

    if (!plan) return next(new AppError('Settlement plan not found', 404));

    res.status(200).json({ success: true, plan });
  } catch (error) {
    next(error);
  }
};

module.exports = { createPlan, listPlans, getPlan };
