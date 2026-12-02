# ADR 0015 — Mountains list in the database, refreshed weekly

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers
> - **In short:** The Mountains page lists the 200 highest Philippine peaks from a database that updates itself every week from Wikipedia. The Climbs Committee adds type and trail class in Admin. Each peak shows MMS's next and past open climbs there.

- **Status:** Proposed
- **Date:** 2026-12-02
- **Deciders:** Owee (asked 2026-12-02: "add more 100 mountains … we need to have this update weekly"; chose database + weekly job, and weekly updates for new peaks, MMS climb history and upcoming MMS climbs)

## Context

`/explore/mountains` showed a fixed top-100 list in code (`topMountains.ts`, from Wikipedia's "List of mountains in the Philippines", CC BY-SA). Growing or correcting it meant a code change and a deploy, and admins could not rate peaks. The plan kept such lists in code until an admin editor existed (open item 24). Cost cap ₱54–₱100/month ([ADR 0001](0001-HOSTING.md)); initial JS budget 120 KB.

## Decision

- **Collection** `mountains/{id}` (id from the name, e.g. `apo`; same-named peaks get their province): `name`, `elevationM`, `provinces`, `lat`/`lng` when known, `rank` (1–200), `source`, `refreshedAt`, and the Climbs Committee's `type`, `trailClass`, `note`. Anyone reads.
- **Weekly job** `refreshMountains` (Mondays 04:00 Manila): fetches the Wikipedia article, keeps the 200 highest, merges Wikipedia's fields only. Peaks that drop out lose their `rank` (hidden), never their ratings. If fewer than 150 rows parse, the article changed shape: it fails and last week's list stays.
- **Admins** edit only `type`, `trailClass`, `note` (Admin → Site content → Mountains). Nobody creates or deletes peaks by hand: the rules allow neither.
- **Page:** until the database has peaks, the static top-100 stays. Ratings on that static list show until a peak has its own. A new **MMS climbs** column shows the next open climb and the years MMS climbed it, matched by the peak's name in climb titles (live, not weekly).

## Consequences

- Cost: one function run and ~200 writes a week, plus one public query per page view. Well inside the free tiers.
- Ratings are never invented: blank shows "—" until the Climbs Committee sets them.
- Matching climbs by name can miss a climb titled differently (e.g. a local name). Fix the title or add the alternate name in brackets.
- Wikipedia's list is incomplete and community-edited; the page says so and credits it.
- Deploy: firestore rules, then the function. The first run fills the list; until then the static list shows.

## Alternatives

- **Code + weekly PR** (GitHub Action regenerates `topMountains.ts`): no database, but every update needs a merge and deploy, and admins can't rate peaks.
- **Database, admin-edited only:** no automatic updates; 200 peaks is a lot to type.

## Related

[ADR 0001](0001-HOSTING.md) · `src/backend/functions/src/scheduled/mountains.js` · `src/frontend/data/mountains.ts` · rules tests in `tests/integration/rules.emulator.mjs`
