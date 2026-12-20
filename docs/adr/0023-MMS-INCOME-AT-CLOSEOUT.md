# ADR 0023 — Exclude MMS income from Open Climb handover

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Officers and leads · ExeCom · Owner · Developers
> - **In short:** MMS-owned income stays with MMS instead of being included in the funds handed over to ExeCom.

- **Status:** Proposed
- **Date:** 2026-12-20
- **Deciders:** Owee (confirmed that MMS income must be subtracted from the ExeCom handover)

## Context

Open Climb closeout calculates funds from verified payments, refunds and actual expenses. MMS income includes Open Climb guest fees and fee lines marked **MMS income**, such as new-member registration fees. Payment records store one total per registration rather than amounts assigned to each fee line.

## Decision

- Subtract only verified net MMS income from the ExeCom handover. Submitted payments and unpaid expected income do not reduce the cash handover.
- For each registration, allocate verified payments less refunds proportionally across its priced fee lines. The MMS share is the fraction represented by guest-fee and `mmsIncome` lines, capped at the expected fee total. Do not count allocations above the expected MMS income.
- Calculate surplus, shortfall and handover after deducting that MMS share, refunds and actual expenses.

## Consequences

- Closeout reports show MMS income separately from the funds handed to ExeCom.
- Partial payments and refunds are allocated consistently without claiming an unverified fee-level payment history.
- The amount is an accounting allocation; the current registration payment model does not record which specific fee line a payment settled.

## Alternatives

- Deduct all expected MMS income: rejected because unpaid fees are not cash held by MMS.
- Deduct MMS lines only after full payment: rejected because it does not allocate partial receipts consistently.
- Ask officers to enter an amount manually: rejected because it duplicates fee and payment records and can vary by filer.

## Related

[#709](https://github.com/Oweeboi011/MMS-Official-Site/issues/709), [ADR 0020](0020-TRAINING-FEES-AND-EXPENSES.md), [Open Climb closeout](../solution-plan/SOLUTION-PLAN.md#open-items).
