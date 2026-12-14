# ADR 0013 — Going / Interested on calendar activities

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers · DPO
> - **In short:** Like Facebook events, signed-in people can mark a calendar activity Going or Interested and see how many others did. Only counts are shown; no names are stored with the answer.

- **Status:** Superseded by [ADR 0017](0017-REMOVE-CALENDAR-RSVPS.md) (posters stay)
- **Date:** 2026-12-01
- **Deciders:** Owee (asked 2026-12-01: "calendar of activities should have like events in facebook", calendar first)

## Context

The Calendar of Activities shows Facebook-style event cards (PR #509) but had no way to say you are coming. Calendar activities come from page content (sample data or `contentEntries`), not from Firestore documents with stable ids. Open climbs already have registrations; this is lighter, for every activity type.

## Decision

- **Collection `eventRsvps/{eventId}__{uid}`.** Fields: `eventId`, `uid`, `status` (`going` or `interested`), `updatedAt`. One answer per person per activity; pressing the same answer again deletes it.
- **Event id** = activity start date + title slug (`2026-12-12-nasugbu-trilogy`), built in `data/eventRsvp.ts`; the rules check the same shape. Editing an activity's date or title starts a fresh count.
- **Access.** Any signed-in person reads all answers (to count) and writes or deletes only their own, under its fixed id. Admins may delete any. Signed-out visitors see "Sign in to say you're going".
- **UI.** Going / Interested chips on each upcoming event card, with "N going · N interested". The change shows at once and is undone if the save fails.

- **Posters** (added 2026-12-01, owner ask "facebook events can have posters"): a calendar entry may carry `data.poster`, an https image link. Upload goes to Storage `event-posters/{uid}/…` (public read, owner create, image ≤ 5 MB, shrunk in the browser to 1600 px). Shown as the card cover and at the top of Details.

## Consequences

- No new cost: one query per 30 shown activities, on the free tier.
- Personal data is minimal: uid and the answer, no name. Counts only, no attendee list. **For the DPO:** the privacy notice should mention activity RSVPs; answers to past activities are not yet cleared automatically.
- Storage cannot see groups (named Firestore database), so any signed-in account may upload to its own `event-posters` folder; a poster only appears once a reviewer publishes the entry. Unused uploads are not cleaned up yet.
- Not a registration: it does not hold a slot, take payment or replace an open climb sign-up.
- Rules tests in `tests/integration/rules.emulator.mjs` cover own answer, someone else's, wrong id, bad status, extra fields, guests and delete.
