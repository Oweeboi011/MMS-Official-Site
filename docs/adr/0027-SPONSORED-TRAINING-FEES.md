# ADR 0027 — Sponsored training fees

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Officers and leads · Members and guests · Admins · Developers
> - **In short:** On a training, each fee can be marked as sponsored for trainees, speakers, TCom or ExeCom. Those people don't pay it, and Finance shows it as sponsored.

- **Status:** Proposed
- **Date:** 2027-01-02
- **Deciders:** Owee (2027-01-02: fees of trainees, speakers, TCom and ExeCom are sponsored on some trainings; "it depends on the training event")

## Context

**Trainees only** and **Speakers pay** ([ADR 0020](0020-TRAINING-FEES-AND-EXPENSES.md)) decide who is charged. They can't free trainees, tell TCom from ExeCom, or show that someone covered the cost.

## Decision

- A Training fee line takes `sponsorTrainees`, `sponsorSpeakers`, `sponsorTcom`, `sponsorExecom` and `sponsoredBy` (free text, ≤ 80). None by default. The amount stays the real one.
- Who is charged comes first (ADR 0020); then a line sponsored for any of the person's parts is not owed. Partly sponsored = two lines.
- Committee comes from `registrations.committees`, copied from the account when they register. Later committee changes don't reprice old registrations. Officers can change it in Edit registration; members can't set it (rules).
- Members joining, officers outside TCom and ExeCom, and guests pay as before.
- Everything sponsored → the server saves the registration as nothing to pay (`paymentStatus: none`), as for staff: never counted or chased as unpaid.
- Finance reports `sponsored` apart from expected, collected and outstanding. Actual costs stay in expenses.
- Trainings only: the climb editor refuses it elsewhere.

## Consequences

- The rule lives twice, in `feeEngine.ts` and `paymentMath.js`; a shared test compares both.
- Registrations made before this have no committee: officers tick it where needed.
- Someone who paid before a fee was sponsored shows as overpaid and is refunded as usual.

## Alternatives

- A fixed rule (committees never pay): wrong, it differs per event.
- Amount 0: frees everyone and hides what was covered.
- A tick per person: easy to miss and repeated for every registrant.

## Related

ADR 0020, `src/frontend/data/feeEngine.ts`, `src/backend/functions/src/paymentMath.js`, `tests/unit/feeEngine.test.ts`, [#953](https://github.com/Oweeboi011/MMS-Official-Site/issues/953).
