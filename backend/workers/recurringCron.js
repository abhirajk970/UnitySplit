const cron = require('node-cron');
const RecurringExpense = require('../models/RecurringExpense');
const Transaction = require('../models/Transaction');
const Group = require('../models/Group');
const { createExpenseEntries } = require('../services/ledgerService');

function initRecurringCron(io = null) {
  // Run daily at midnight: 0 0 * * *
  // (Also triggers check on startup)
  console.log('⏰ Recurring expense cron worker initialized');

  cron.schedule('0 0 * * *', async () => {
    await processDueRecurringExpenses(io);
  });

  // Run initial check on server start asynchronously
  setTimeout(() => {
    processDueRecurringExpenses(io).catch(err => console.error('Cron initial check error:', err));
  }, 10000);
}

async function processDueRecurringExpenses(io = null) {
  try {
    const now = new Date();
    const dueList = await RecurringExpense.find({
      isActive: true,
      nextRunDate: { $lte: now },
    });

    if (dueList.length === 0) return;

    console.log(`⏰ Processing ${dueList.length} due recurring expenses...`);

    for (const rec of dueList) {
      const group = await Group.findById(rec.groupId);
      if (!group || group.isArchived) continue;

      const n = rec.participants.length || group.members.length;
      const baseShare = Math.floor(rec.amountMinor / n);
      const remainder = rec.amountMinor - baseShare * n;

      const splits = (rec.participants.length > 0 ? rec.participants : group.members).map((uid, idx) => ({
        user: uid,
        amountMinor: baseShare + (idx < remainder ? 1 : 0),
        status: 'APPROVED',
      }));

      // Create transaction
      const transaction = await Transaction.create({
        description: `[Recurring] ${rec.description}`,
        amountMinor: rec.amountMinor,
        group: rec.groupId,
        paidBy: rec.paidBy,
        category: rec.category,
        splitType: 'EQUAL',
        splits,
      });

      // Update ledger
      await createExpenseEntries(transaction);

      // Advance nextRunDate
      const nextDate = new Date(rec.nextRunDate);
      if (rec.frequency === 'WEEKLY') {
        nextDate.setDate(nextDate.getDate() + 7);
      } else {
        nextDate.setMonth(nextDate.getMonth() + 1);
      }
      rec.nextRunDate = nextDate;
      await rec.save();

      if (io) {
        io.to(rec.groupId.toString()).emit('expense-added', { transaction });
      }
    }
  } catch (error) {
    console.error('❌ Error processing recurring expenses:', error);
  }
}

module.exports = { initRecurringCron, processDueRecurringExpenses };
