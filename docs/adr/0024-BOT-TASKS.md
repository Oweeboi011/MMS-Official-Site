# ADR 0024 — BOT tasks on the Tasksboard

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Officers and leads · Admins · Developers
> - **In short:** BOT can file tasks under BOT on the Tasksboard, next to ExeCom and TCom.

- **Status:** Proposed
- **Date:** 2026-12-21
- **Deciders:** Owee (2026-12-21: go on the refinement list, which named BOT missing from Tasks)

## Context

[ADR 0012](0012-COMMITTEE-TASK-TRACKER.md) gives BOT members access to the Tasksboard, but a task's `committee` is only `execom` or `tcom`, so BOT work has to be filed under another committee.

## Decision

- `tasks.committee` adds `bot` (label BOT). The rules accept `execom`, `tcom` or `bot`.
- Access is unchanged: admins and members of BOT, ExeCom or TCom read and write every task.

## Consequences

- Filters, board grouping, timeline and CSV list BOT as a third committee.
- Firestore rules must be deployed before BOT tasks can be saved.

## Alternatives

- Keep two committees and file BOT work under ExeCom: hides who owns it.

## Related

[ADR 0012](0012-COMMITTEE-TASK-TRACKER.md) (amended by this record) · [ADR 0021](0021-COMMITTEE-ADMINS-AND-CONTRIBUTORS.md)
