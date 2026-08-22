# ADR-002: Min Cash Flow for Debt Settlement

**Date:** 2026-07-19  
**Status:** Accepted  
**Deciders:** Engineering Team

---

## Context

When N people split expenses across a group, the naive representation produces one debt record per payer-participant pair per transaction. For a group of 5 people with 20 expenses, this can easily generate 80+ individual debts.

Presenting all 80 debts to users is unusable. Settling them individually wastes money (bank fees per transfer).

---

## Decision

We apply the **Min Cash Flow Algorithm** (greedy balance aggregation) to reduce N*(N-1) potential debts to at most N-1 transactions.

**Algorithm:**
1. Compute net balance for each user: `balance[user] = sum(credits) - sum(debits)`
2. Separate into creditors (balance > 0) and debtors (balance < 0)
3. Greedily match largest creditor with largest debtor
4. Transfer `min(debtor_balance, creditor_balance)` and move to next

This is implemented in `backend/utils/solver.js`. All inputs and outputs are in integer minor units.

**Correctness guarantee:** The total amount transferred in the result equals the total debt in the input (balance conservation). This is verified by 11 unit tests.

---

## Consequences

**Positive:**
- Users see the minimum number of payments needed to settle debts
- Fewer bank transactions → less transaction overhead
- Algorithm is O(n log n) — negligible for group sizes ≤ 100

**Negative:**
- The "optimal" settlement may not match intuitive expectations (e.g., A→C directly instead of A→B→C)
- Does not account for payment method constraints (e.g., "I can only pay via UPI")

---

## Settlement Plan Versioning

Because the settlement is computed dynamically, it changes whenever expenses are added or payments confirmed. We introduce `SettlementPlan` as an immutable snapshot with a `ledgerVersion` field. Plans become `STALE` when `group.ledgerVersion` advances past the plan's version.
