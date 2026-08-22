const mongoose = require('mongoose');
const Group = require('../models/Group');
const LedgerEntry = require('../models/LedgerEntry');
const SettlementPlan = require('../models/SettlementPlan');
const Transaction = require('../models/Transaction');
const Settlement = require('../models/Settlement');
const { minimizeCashFlow } = require('../utils/solver');

/**
 * Core ledger service. All financial operations that change balances go through here.
 * Uses MongoDB sessions for atomicity where needed.
 */

// ── Expense Entries ───────────────────────────────────────────────────────────

/**
 * Create balanced LedgerEntries for a new expense and increment group ledgerVersion.
 * Must be called inside a Mongoose session/transaction for atomicity.
 *
 * @param {mongoose.ClientSession} session
 * @param {object} expense - The saved Transaction document
 */
async function createExpenseEntries(session, expense) {
  const group = await Group.findByIdAndUpdate(
    expense.group,
    { $inc: { ledgerVersion: 1 } },
    { new: true, session },
  );

  const newVersion = group.ledgerVersion;
  const entries = [];

  for (const split of expense.splits) {
    if (split.user.toString() === expense.paidBy.toString()) continue; // skip self

    // Participant DEBIT: participant owes the payer
    entries.push({
      groupId:       expense.group,
      ledgerVersion: newVersion,
      type:          'EXPENSE_DEBIT',
      debitUserId:   split.user,
      creditUserId:  expense.paidBy,
      amountMinor:   split.amountMinor,
      sourceType:    'expense',
      sourceId:      expense._id,
      occurredAt:    expense.createdAt || new Date(),
      createdBy:     expense.paidBy,
    });

    // Payer CREDIT: payer is owed by this participant
    entries.push({
      groupId:       expense.group,
      ledgerVersion: newVersion,
      type:          'EXPENSE_CREDIT',
      debitUserId:   split.user,
      creditUserId:  expense.paidBy,
      amountMinor:   split.amountMinor,
      sourceType:    'expense',
      sourceId:      expense._id,
      occurredAt:    expense.createdAt || new Date(),
      createdBy:     expense.paidBy,
    });
  }

  if (entries.length > 0) {
    await LedgerEntry.insertMany(entries, { session });
  }

  // Mark any active settlement plans as STALE
  await markPlansStale(expense.group, newVersion, session);

  return newVersion;
}

// ── Payment Entries ───────────────────────────────────────────────────────────

/**
 * Create offsetting LedgerEntries when a payment is CONFIRMED.
 * Increments group ledgerVersion.
 *
 * @param {mongoose.ClientSession} session
 * @param {object} payment - The saved Payment document
 */
async function createPaymentEntries(session, payment) {
  const group = await Group.findByIdAndUpdate(
    payment.groupId,
    { $inc: { ledgerVersion: 1 } },
    { new: true, session },
  );

  const newVersion = group.ledgerVersion;

  const entries = [
    {
      groupId:       payment.groupId,
      ledgerVersion: newVersion,
      type:          'PAYMENT_DEBIT',
      debitUserId:   payment.fromUserId,
      creditUserId:  payment.toUserId,
      amountMinor:   payment.amountMinor,
      sourceType:    'payment',
      sourceId:      payment._id,
      occurredAt:    payment.confirmedAt || new Date(),
      createdBy:     payment.fromUserId,
    },
    {
      groupId:       payment.groupId,
      ledgerVersion: newVersion,
      type:          'PAYMENT_CREDIT',
      debitUserId:   payment.fromUserId,
      creditUserId:  payment.toUserId,
      amountMinor:   payment.amountMinor,
      sourceType:    'payment',
      sourceId:      payment._id,
      occurredAt:    payment.confirmedAt || new Date(),
      createdBy:     payment.fromUserId,
    },
  ];

  await LedgerEntry.insertMany(entries, { session });
  await markPlansStale(payment.groupId, newVersion, session);

  return newVersion;
}

// ── Balance Computation ───────────────────────────────────────────────────────

/**
 * Compute current net balances for a group by aggregating all LedgerEntries
 * AND Settlement records (legacy).
 *
 * Returns the same format as minimizeCashFlow input:
 * Array<{ from: string, to: string, amountMinor: number }>
 *
 * @param {string|ObjectId} groupId
 * @returns {{ balanceMap: object, settlementEdges: Array }}
 */
async function computeBalances(groupId) {
  const gid = typeof groupId === 'string' ? new mongoose.Types.ObjectId(groupId) : groupId;

  // Build debt edges from expense splits (existing Transactions)
  const transactions = await Transaction.find({ group: gid });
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

  // Subtract confirmed settlements
  const settlements = await Settlement.find({ group: gid });
  for (const s of settlements) {
    edges.push({
      from: s.toUser.toString(),
      to:   s.fromUser.toString(),
      amountMinor: s.amountMinor,
    });
  }

  const settlementEdges = minimizeCashFlow(edges);

  // Also compute per-user net balance map (positive = owed money, negative = owes money)
  const balanceMap = {};
  for (const edge of edges) {
    balanceMap[edge.from] = (balanceMap[edge.from] || 0) - edge.amountMinor;
    balanceMap[edge.to]   = (balanceMap[edge.to]   || 0) + edge.amountMinor;
  }

  return { balanceMap, settlementEdges };
}

// ── Settlement Plan Staleness ─────────────────────────────────────────────────

/**
 * Mark all ACTIVE settlement plans for a group as STALE when the ledger version advances.
 *
 * @param {string|ObjectId} groupId
 * @param {number} newVersion
 * @param {mongoose.ClientSession} [session]
 */
async function markPlansStale(groupId, newVersion, session) {
  await SettlementPlan.updateMany(
    {
      groupId,
      status: 'ACTIVE',
      ledgerVersion: { $lt: newVersion },
    },
    {
      $set: {
        status: 'STALE',
        staleAt: new Date(),
      },
    },
    session ? { session } : {},
  );
}

/**
 * Create a named, versioned settlement plan snapshot.
 *
 * @param {string|ObjectId} groupId
 * @param {string} name
 * @param {string|ObjectId} createdBy
 */
async function createSettlementPlan(groupId, name, createdBy) {
  const group = await Group.findById(groupId);
  if (!group) throw new Error('Group not found');

  const { settlementEdges } = await computeBalances(groupId);

  const plan = await SettlementPlan.create({
    groupId,
    name,
    ledgerVersion: group.ledgerVersion,
    status: 'ACTIVE',
    edges: settlementEdges.map((e) => ({
      from:        e.from,
      to:          e.to,
      amountMinor: e.amountMinor,
    })),
    createdBy,
  });

  return plan;
}

module.exports = {
  createExpenseEntries,
  createPaymentEntries,
  computeBalances,
  markPlansStale,
  createSettlementPlan,
};
