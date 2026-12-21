# ADR 0025 — Task priority, comments and templates

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Officers and leads · Admins · Developers
> - **In short:** Tasks get a priority, a comment thread, and admin-written templates that create a set of tasks for a climb.

- **Status:** Proposed
- **Date:** 2026-12-21
- **Deciders:** Owee (2026-12-21: "do all recommendations"; templates written by admins in the app, no built-in content)

## Context

The Tasksboard ([ADR 0012](0012-COMMITTEE-TASK-TRACKER.md), [ADR 0024](0024-BOT-TASKS.md)) has a change history but no way to discuss a task, mark what matters most, or repeat the same set of tasks for each climb.

## Decision

- `tasks.priority`: `normal` (default when missing), `high` or `low`. High is flagged on the table and board and sorts first under Sort by priority.
- `tasks/{id}/comments`: `{ at, byUid, byName, text ≤ 1000 }`. Officers read and post as themselves; the author or an admin removes one; leftovers may go once the task is deleted (as history).
- `taskTemplates/{id}`: `{ name ≤ 100, rows ≤ 50, updatedBy, updatedAt }`, each row a task title, committee, days before and notes. Officers read and use templates; only admins write them. Using one creates ordinary tasks (checked by the task rules), due N days before a picked climb's start or a date, linked to the climb.
- Overdue tasks also send a bell notice to the owner once a day (id per owner and day), from the existing 09:00 reminder job.

## Consequences

- Firestore rules must be deployed before priority, comments or templates can be saved; functions for the bell notices.
- No template content ships with the site: admins write them.

## Alternatives

- Comments inside the task document: one write per comment rewrites the task and its history line.
- Built-in climb-prep template: would invent MMS procedure.
- A calendar feed of due dates: declined by the owner (private links leak task titles).

## Related

[ADR 0012](0012-COMMITTEE-TASK-TRACKER.md) · [ADR 0024](0024-BOT-TASKS.md)
