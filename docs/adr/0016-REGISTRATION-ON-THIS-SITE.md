# ADR 0016 — Climb registration moves to this site

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers
> - **In short:** From now on people register for climbs, pay and upload documents on www.metropolitanms.org, not on the old Open Climbs app. Signed in, the climb page shows Register; signed out, How to join.

- **Status:** Accepted (2026-12-09). Old app frozen the same day: final copy of data and files (183 registrations, 344 files), and `mms-open-climbs.web.app` redirects every old link here (301; `/event/:id` → `/climbs/:id`). Config: `tools/admin/old-app-redirect.json`. Its database and storage rules deny every app read and write; its daily reminder job is deleted. Undo: redeploy the old repo's rules and functions.
- **Date:** 2026-12-09
- **Deciders:** Owee (2026-12-09: "we will using this site moving forward"; "if im already signed-in, register button should be there already")

## Context

Registration, My climbs, payments and documents were built behind `VITE_REGISTRATION_ENABLED`, on for preview only, "until the switch" from `mms-open-climbs.web.app` (ADR 0005). Both apps use the same Firebase project, database and registration shape, so accounts and past registrations carry over.

## Decision

- Production builds set `VITE_REGISTRATION_ENABLED=true` (`scripts/deploy.mjs`, preview and main).
- Climb page: signed in → **Register**; signed out → **How to join this climb** + the free-account card. Notify me stays only for a build with the switch off.
- Emails (`EMAILS_ENABLED`) stay off until Brevo (item 8); officers contact registrants themselves. Reminders (`REMINDERS_ENABLED`) are on as bell notices, old climbs included (owner 2027-01-01): balances daily before a climb and Mondays once it is over; feedback requests only within 30 days of its end.

## Consequences

- Waiver and privacy texts (old-app wording, 2026-10-18) and the DRAFT refund policy go live as they are; officers + DPO should confirm them (item 32).
- Each climb's GCash QR must be an MMS-owned account (item 23); set it in Edit climb → Fees and payment.
- The old app still works on the same data; retire it and redirect `event/:id` → `/climbs/:id` (ADR 0008) when officers are ready.

## Alternatives

- Keep registration on the old app until every approval is in: rejected by the owner; one place for guests.
- Notify me only, officers add walk-ins: kept as the fallback when the switch is off.

## Related

ADR 0005 (Open Climbs on Firebase) · ADR 0007 (manual payments) · ADR 0008 (climb URLs) · ADR 0013 (event RSVPs)
