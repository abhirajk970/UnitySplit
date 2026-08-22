/**
 * Min Cash Flow Algorithm — simplifies a debt graph to the minimum number of transactions.
 *
 * All amounts are in INTEGER minor units (e.g. paise). No floating-point arithmetic.
 *
 * @param {Array<{from: string, to: string, amountMinor: number}>} transactions
 *   Array of debts: `from` owes `amountMinor` to `to`.
 * @returns {Array<{from: string, to: string, amountMinor: number}>}
 *   Simplified set of payments that settles all debts.
 */
function minimizeCashFlow(transactions) {
  const balances = {};

  // 1. Calculate net balance for each person (in integer minor units)
  for (const t of transactions) {
    if (!balances[t.from]) balances[t.from] = 0;
    if (!balances[t.to]) balances[t.to] = 0;

    balances[t.from] -= t.amountMinor; // they owe money (net negative)
    balances[t.to]   += t.amountMinor; // they are owed money (net positive)
  }

  // 2. Separate into debtors (negative balance) and creditors (positive balance)
  const debtors   = [];
  const creditors = [];

  for (const [user, balance] of Object.entries(balances)) {
    if (balance > 0) {
      creditors.push({ user, amount: balance });
    } else if (balance < 0) {
      debtors.push({ user, amount: -balance }); // store as positive
    }
    // balance === 0 → already settled, skip
  }

  // 3. Greedy matching — pair largest debtor with largest creditor each iteration
  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const result = [];
  let d = 0;
  let c = 0;

  while (d < debtors.length && c < creditors.length) {
    const debtor   = debtors[d];
    const creditor = creditors[c];

    const settled = Math.min(debtor.amount, creditor.amount);

    result.push({
      from: debtor.user,
      to: creditor.user,
      amountMinor: settled, // integer minor units
    });

    debtor.amount   -= settled;
    creditor.amount -= settled;

    // Move past exhausted entries (use 0 threshold since all values are integers)
    if (debtor.amount === 0) d++;
    if (creditor.amount === 0) c++;
  }

  return result;
}

module.exports = { minimizeCashFlow };
