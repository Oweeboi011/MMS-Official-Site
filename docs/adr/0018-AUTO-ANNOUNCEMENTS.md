# ADR 0018 — New climbs and merch post an announcement

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Admins · Developers
> - **In short:** When a climb is first listed (Open or Closed) or a merch item is first published, the site posts an announcement for it on the home page and News, with a link. Officers can edit or delete it like any other.

- **Status:** Proposed
- **Date:** 2026-12-09
- **Deciders:** Owee (2026-12-09: "all announcements, new contents, will be shown in home page"; yes to automating them)

## Context

Announcements were typed by hand in /admin, so new climbs and merch often went unannounced. The home page shows the latest three (What's new).

## Decision

- Functions `announceClimb` (`climbs/{id}`) and `announceMerch` (`merch/{id}`) run on every write. A climb going from not listed to Open/Closed, or merch to Published, creates `announcements/climb-{id}` or `merch-{id}`: title "New climb: …" / "New merch: …", date and place or price and order-by, category Climbs / Club, published at once.
- Fixed ids and `create()`: one post per climb or item, ever. Re-listing, retries and later edits don't post again; an officer's edit or delete stands.
- Announcements gain an optional `link` (a page path on this site, rules-checked); cards show "See details →".

## Consequences

- Climbs already open before this didn't get a post; officers add one by hand if wanted.
- Two small triggers: well within the free tier (one write per climb or item).
- Deleting an auto post is final for that climb or item; to post again, write one by hand.

## Alternatives

- Post from the admin page on save: skipped when data is changed elsewhere (scripts, other tools), and it duplicates logic in the browser.
- A "Post announcement" tickbox: one more thing to forget.

## Related

ADR 0017 (merch), `src/backend/functions/src/shared/autoAnnounce.js`, `tests/unit/functions/autoAnnounce.test.js`.
