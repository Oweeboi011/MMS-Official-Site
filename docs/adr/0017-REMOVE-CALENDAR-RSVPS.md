# ADR 0017 — Remove Going / Interested from calendar activities

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers · DPO
> - **In short:** Calendar activities no longer have Going / Interested buttons or counts. TCom adds trainees to training sessions. The climb page's "Notify me when registration opens" stays.

- **Status:** Proposed
- **Date:** 2026-12-14
- **Deciders:** Owee (2026-12-14: "we dont need the going and interested anymore")

## Context

[ADR 0013](0013-EVENT-RSVPS.md) added Facebook-style Going / Interested on calendar activities. The owner no longer wants it. Two features reuse its `eventRsvps` collection: **Notify me** on climb pages (saved as `interested`, read by admins' Waiting for registration list) and BMCM sessions, where Going also put the member on the trainee list.

## Decision

- Remove the Going / Interested buttons and counts from event cards, event Details and event pages.
- BMCM trainees: calendar editors (admins, BOT, ExeCom, TCom) add them under **Add a trainee**; members no longer add themselves.
- Drop **Going to** from admin member profiles and the directory CSV.
- Keep `eventRsvps`, its rules and **Notify me** unchanged. Event posters from ADR 0013 stay.

## Consequences

- Fewer reads: the calendar and event pages no longer query `eventRsvps`.
- Old Going / Interested answers stay in Firestore, unread. Clearing them is the same open DPO item as before.
- No rules change, so nothing to deploy for this. The rules still let a member add or remove themselves on a session (`joinsSelf`), unused by the site now; tighten it with the next rules release.
- `tools/admin/backfill-trainees.mjs` (Going → trainees) deleted.

## Alternatives

- Remove `eventRsvps` entirely, with Notify me: rejected, owner keeps Notify me.
- Keep a "Join this session" button on BMCM sessions only: rejected, TCom adds trainees.

## Related

[ADR 0013](0013-EVENT-RSVPS.md) · `src/frontend/services/eventRsvps.ts` · `src/frontend/components/NotifyMe.tsx`
