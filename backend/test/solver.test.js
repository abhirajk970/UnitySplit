/**
 * Unit tests for the Min Cash Flow solver (utils/solver.js)
 *
 * All amounts in integer minor units (paise).
 * No floating-point arithmetic — only integer math.
 */
const { minimizeCashFlow } = require('../utils/solver');

describe('minimizeCashFlow', () => {
  // ── Basic cases ────────────────────────────────────────────────────────────

  test('empty input returns empty array', () => {
    expect(minimizeCashFlow([])).toEqual([]);
  });

  test('single self-transaction returns empty (zero net balance)', () => {
    // If A owes B and B owes A the same amount, they cancel out
    const result = minimizeCashFlow([
      { from: 'A', to: 'B', amountMinor: 1000 },
      { from: 'B', to: 'A', amountMinor: 1000 },
    ]);
    expect(result).toEqual([]);
  });

  test('simple two-person debt', () => {
    const result = minimizeCashFlow([{ from: 'A', to: 'B', amountMinor: 5000 }]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ from: 'A', to: 'B', amountMinor: 5000 });
  });

  test('three-person triangle reduces to 2 transactions', () => {
    // A → B 1000, B → C 1000, C → A 1000 → everyone even
    const result = minimizeCashFlow([
      { from: 'A', to: 'B', amountMinor: 1000 },
      { from: 'B', to: 'C', amountMinor: 1000 },
      { from: 'C', to: 'A', amountMinor: 1000 },
    ]);
    expect(result).toHaveLength(0); // all cancel out
  });

  test('classic 3-person problem reduces to minimum transactions', () => {
    /**
     * A paid for everything (3000). B owes A 1000, C owes A 2000.
     * Min cash flow: B→A 1000, C→A 2000 (already minimal: 2 transactions)
     */
    const result = minimizeCashFlow([
      { from: 'B', to: 'A', amountMinor: 1000 },
      { from: 'C', to: 'A', amountMinor: 2000 },
    ]);
    expect(result).toHaveLength(2);
    const totalSettled = result.reduce((s, e) => s + e.amountMinor, 0);
    expect(totalSettled).toBe(3000);
  });

  test('4-person chain optimized to 3 transactions', () => {
    /**
     * A owes B 1000, B owes C 1000, C owes D 1000.
     * Net: A = -1000, B = 0, C = 0, D = +1000.
     * Optimal: A→D 1000 (1 transaction)
     */
    const result = minimizeCashFlow([
      { from: 'A', to: 'B', amountMinor: 1000 },
      { from: 'B', to: 'C', amountMinor: 1000 },
      { from: 'C', to: 'D', amountMinor: 1000 },
    ]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ from: 'A', to: 'D', amountMinor: 1000 });
  });

  // ── Integer precision ──────────────────────────────────────────────────────

  test('preserves exact integer amounts (no floating-point drift)', () => {
    // 100.01 + 200.02 = 300.03 — all in paise so no floating-point issue
    const result = minimizeCashFlow([
      { from: 'A', to: 'B', amountMinor: 10001 },
      { from: 'A', to: 'C', amountMinor: 20002 },
    ]);
    const totalSettled = result.reduce((s, e) => s + e.amountMinor, 0);
    expect(totalSettled).toBe(30003);
  });

  test('all amounts in result are integers', () => {
    const result = minimizeCashFlow([
      { from: 'A', to: 'B', amountMinor: 3333 },
      { from: 'C', to: 'B', amountMinor: 6667 },
    ]);
    for (const edge of result) {
      expect(Number.isInteger(edge.amountMinor)).toBe(true);
    }
  });

  // ── Balance conservation ───────────────────────────────────────────────────

  test('total settled amount equals total debt in all cases', () => {
    const debts = [
      { from: 'A', to: 'D', amountMinor: 3000 },
      { from: 'B', to: 'D', amountMinor: 5000 },
      { from: 'C', to: 'D', amountMinor: 2000 },
      { from: 'A', to: 'E', amountMinor: 1000 },
    ];

    // Build balance map to compute what the net payments should be
    const balance = {};
    for (const d of debts) {
      balance[d.from] = (balance[d.from] || 0) - d.amountMinor;
      balance[d.to]   = (balance[d.to]   || 0) + d.amountMinor;
    }

    const result = minimizeCashFlow(debts);

    // Verify result is balance-preserving
    const resultBalance = {};
    for (const e of result) {
      resultBalance[e.from] = (resultBalance[e.from] || 0) - e.amountMinor;
      resultBalance[e.to]   = (resultBalance[e.to]   || 0) + e.amountMinor;
    }

    for (const [user, bal] of Object.entries(balance)) {
      expect(resultBalance[user] ?? 0).toBe(bal);
    }
  });

  // ── Edge cases ─────────────────────────────────────────────────────────────

  test('duplicate transactions between same pair are aggregated correctly', () => {
    // Two separate payments A→B
    const result = minimizeCashFlow([
      { from: 'A', to: 'B', amountMinor: 500 },
      { from: 'A', to: 'B', amountMinor: 300 },
    ]);
    // Net: A = -800, B = +800 → 1 transaction of 800
    expect(result).toHaveLength(1);
    expect(result[0].amountMinor).toBe(800);
  });

  test('6-person group produces fewer transactions than N*(N-1)/2', () => {
    // Worst case naive: 6*5/2=15 transactions. Min cash flow should be at most N-1=5.
    const debts = [
      { from: 'A', to: 'F', amountMinor: 1000 },
      { from: 'B', to: 'F', amountMinor: 2000 },
      { from: 'C', to: 'E', amountMinor: 1500 },
      { from: 'D', to: 'E', amountMinor: 500 },
      { from: 'A', to: 'D', amountMinor: 800 },
    ];
    const result = minimizeCashFlow(debts);
    expect(result.length).toBeLessThanOrEqual(5); // at most N-1 transactions
  });
});
