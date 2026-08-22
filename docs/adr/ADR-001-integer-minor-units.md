# ADR-001: Integer Minor Units for All Monetary Values

**Date:** 2026-07-19  
**Status:** Accepted  
**Deciders:** Engineering Team

---

## Context

JavaScript's IEEE 754 floating-point representation cannot exactly represent many decimal fractions. This causes classic bugs like `0.1 + 0.2 !== 0.3`. In a financial application, even a single paise discrepancy in a running sum corrupts balances.

Examples of bugs in the original codebase:
- `100.50 / 3` → `33.499999999999996` instead of `33.50`
- Repeated splits causing balance drift that accumulates across many transactions
- `toFixed(2)` masking the drift at display time but not at calculation time

---

## Decision

**All monetary values are stored and processed as 64-bit integers in minor units** (e.g., paise for INR, cents for USD).

Rules:
1. **At the API boundary (input):** Client sends decimal amounts (e.g., `100.50`). Server converts immediately via `Math.round(decimal * 100)`.
2. **In the database:** `amountMinor: Number` with `validate: Number.isInteger`.
3. **In the solver:** All arithmetic uses integer operations only. No `toFixed`, no `parseFloat`.
4. **At the display boundary (output):** Client divides by 100 for display only (`(minorUnits / 100).toFixed(2)`).
5. **EQUAL split remainder:** Distributed one minor unit at a time to the first N participants (deterministic, no floating-point).

Fields affected: `Transaction.amountMinor`, `Transaction.splits[].amountMinor`, `Settlement.amountMinor`, `Payment.amountMinor`, `LedgerEntry.amountMinor`, `SettlementPlan.edges[].amountMinor`, `ReceiptImport.*Minor`.

---

## Consequences

**Positive:**
- Exact arithmetic — no rounding errors in any calculation
- Database values are canonical, not display values
- Unit tests can use `===` for financial assertions

**Negative:**
- Client code must always remember to divide by 100 for display
- API documentation must clearly explain the minor-units convention

---

## Rejected Alternatives

- **Decimal.js library:** Adds dependency, but the real fix is to not use floats at all
- **Storing as strings:** Correct but complicates MongoDB aggregations
- **`toFixed(2)` rounding at each step:** Masks drift but doesn't eliminate it
