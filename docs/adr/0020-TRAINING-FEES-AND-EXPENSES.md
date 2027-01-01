# ADR 0020 — Fees and expenses for trainings

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers
> - **In short:** A BMCM batch is a Training record with fees, payments and expenses like a climb. Session fees and session expenses are lines on the batch tagged with the session. Admins and TCom run it.

- **Status:** Proposed
- **Date:** 2026-12-15
- **Deciders:** Owee (2026-12-15: "there will be fees and expenses in trainings too"; chose per batch and per session, pay like climbs, admins + TCom)

## Context

Training climbs (climb type Training) already had fees, receipts, verification and expenses. The BMCM course and its calendar sessions (lectures, practicals) had no money tracking.

## Decision

- A batch (e.g. BMCM 2027) is a climb record of type Training, listed on the BMCM page: fee schedule, MMS QR or own GCash (ADR 0019), enrolment, receipts, verification, official receipt, expenses, /finance.
- Fee lines and expense lines take an optional `session` (free text, ≤ 80). Blank = the course as a whole. Session fees are usually optional add-ons trainees tick.
- Admins and TCom manage training records (verify payments, edit enrolments, record expenses); climbs stay admin-only. BOT, ExeCom and TCom see training totals on /finance.
- Officers and speakers pay too when a Training charges them (owner 2026-12-20: transport, climb and food fees; "even speakers will pay too sometime"). They register on the record. Accounts listed under the record's officers skip **Trainees only** lines; role **Speaker** pays only **Speakers pay** lines. Role comes from the admin-set officer list, never the registrant.
- Every event page shows its expenses to BOT, ExeCom and TCom only (owner 2026-12-29). Climbs and linked sessions read the record's `climbExpenses`; other calendar events keep theirs in `eventExpenses`, apart from the public entry. /finance lists them under Other events and counts them in the totals (owner 2026-12-30).
- Expenses are what officers spend, never public (owner 2026-12-30): the public Expected expenses field on training events is gone (old lines move to `eventExpenses` as budgets the next time the event is saved); Edit climb and Edit event edit the committee-only list.
- Delivered in steps: (1) session tags + hints, (2) TCom access in rules and the admin page, (3) /finance trainings with per-session lines, (4) calendar sessions link to their batch.

## Consequences

- No second payment system: every climb screen and rule works for trainings.
- Registrations store fee label and amount, not the session; per-session money is matched by label to the batch's fee lines.
- TCom write access to registrations of training records widens who sees trainee health and contact details: rules limit it to `type == 'training'`.

## Alternatives

- A separate `trainings` collection: duplicate fees, payments, rules and reports.
- Fees on each calendar session: no one batch total; payments split across many pages.

## Related

ADR 0007 (manual payments), ADR 0019 (MMS QR), `src/frontend/data/feeModel.ts`, `data/adminRegistrations.ts` (`expensesBySession`), `tests/unit/trainingMoney.test.ts`.

## Update 2026-12-30: officers and speakers register automatically

Owner: fees are paid before the event, so officers and speakers are registered on the linked Training record when listed on the published event, not only when ticked Attended. Functions do it, since not every calendar editor may write registrations. `registrations.staffRole` prices people who are staff of one session but not listed on the record; members cannot set it. An unpaid balance warns on the attendance list and never blocks the tick.

## Update 2027-01-01: members joining, not training

Members joining a Training pay its shared costs, not **Trainees only** lines. An admin or TCom ticks **Joining only** in Edit registration, stored as `registrations.staffRole: 'joining'`. Members cannot set it: a self-declared choice would let a trainee skip the course fee. Until ticked, a person is charged as a trainee.
