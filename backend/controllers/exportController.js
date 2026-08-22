const Group = require('../models/Group');
const Transaction = require('../models/Transaction');
const { minimizeCashFlow } = require('../utils/solver');
const { generateCsvExport, streamPdfReport } = require('../services/exportService');
const { AppError } = require('../middleware/errorHandler');

// @desc    Export group financial audit report in PDF or CSV format
// @route   GET /api/groups/:groupId/export?format=pdf|csv
// @access  Private
const exportGroupReport = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const format = (req.query.format || 'pdf').toLowerCase();

    const group = await Group.findById(groupId).populate('members', 'name email avatar');
    if (!group) return next(new AppError('Group not found', 404));

    if (!group.members.some(m => m._id.toString() === req.user.id)) {
      return next(new AppError('Access denied: you are not a member of this group', 403));
    }

    const transactions = await Transaction.find({ group: groupId })
      .populate('paidBy', 'name email avatar')
      .populate('splits.user', 'name email avatar')
      .sort({ createdAt: 1 });

    const memberIds = group.members.map(m => m._id.toString());
    const settlement = minimizeCashFlow(transactions, memberIds);

    if (format === 'csv') {
      const csvString = generateCsvExport(group, transactions);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${group.name.replace(/[^a-z0-9]/gi, '_')}_Ledger.csv"`);
      return res.status(200).send(csvString);
    }

    // Default: PDF Stream
    return streamPdfReport(group, transactions, settlement, res);
  } catch (error) {
    next(error);
  }
};

module.exports = { exportGroupReport };
