# API

> - **Purpose:** The server functions and outside services the site uses.
> - **For:** Developers · Site admins
> - **In short:** Small server programs (Cloud Functions) send emails and reminders and keep counts up to date. This lists each one, what starts it and what it does.

Backend endpoints and external APIs. Code: `src/backend/functions/src`.

## Cloud Functions (`mms-official-site-513809`, `asia-southeast1`)

| Function | Trigger | Does |
|----------|---------|------|
| `billingHardStop` | Pub/Sub `billing-budget` | `costAmount ≥ budgetAmount` → unlink project billing. Logic `budget.js`; tests `tests/unit/budget.test.ts` |

Needs Project Billing Manager on the compute service account ([open items](../solution-plan/SOLUTION-PLAN.md#open-items)). After a stop: Firebase console → Usage and billing → link billing again.

### Open Climbs (ported from mms-open-climbs, phase 1; all deployed 2026-11-08)

Firestore database `openclimbs`. Emails only when `EMAILS_ENABLED=true`, and the daily reminder job (`sendReminderNotifications`: payment, paperwork and climb reminders, officer summaries, thank-yous) only when `REMINDERS_ENABLED=true`; both off until the switch. Tests: `tests/unit/functions`.

The local changes report a skipped welcome email as not sent, reject release-note email jobs while sending is disabled, and surface missing Brevo credentials as failures. Release-note jobs are held as uncertain atomically when claimed; interrupted legacy jobs without a recorded outcome and missing job records also require manual reconciliation. Partial sends and uncertain thank-you deliveries are held rather than automatically retried. Client rules prevent changing a held thank-you recipient, attendance or status, deleting its registration, or editing delivery markers; unrelated registration edits still work. Admin SDK writers bypass these rules and must also be stopped during reconciliation. Provider responses and network error details are not included in error messages.

| Group | Functions | Code |
|-------|-----------|------|
| Registration triggers | `onRegistrationCreated`, `onRegistrationUpdated`, `onRegistrationDeleted`, `onRegistrationDetailsWritten` | `triggers/registrations.js`, `triggers/memberDetails.js` |
| Climb + admin triggers | `onClimbUpdated`, `announceClimb` / `announceMerch` (first listed / published → one announcement, ADR 0018), `syncAdminClaim`, `syncPublicPhoto` (runs only when `memberDetails.publicPhoto`, `hasPhoto`, `photoShared` or `photoAt` (new upload) change: public copy on Leadership cards linked to the member that are blank or on their old copy; off → removed; admin uploads never touched), `linkPublicPhoto` (card's `uid` changed → new member's copy, old one dropped), `onReleaseNoteEmailJobCreated` | `triggers/` |
| Scheduled | `sendReminderNotifications` (payment, paperwork, no-show) · `refreshSiteStats` (daily 03:00 Manila → `siteStats/public`: accounts, distinct climbers, climbs, completed) · `refreshFinanceSummary` (daily 03:15 Manila → `financeSummary/current`: money per climb, no names) | `scheduled/` |
| Callables (admin) | `ensureAdminClaim`, `refreshFinanceNow` (rebuild `financeSummary` now), `createUser`, `updateUserProfile`, `deleteUserAccount`, release notes ×4, insights ×4 | `callables/` |

Release-note drafts (`generateReleaseNoteDraft`): checkpoint = `sourceCommit` of the last **published** note with `sourceRepo` = this repo (rules require a sha `sourceCommit` with a non-empty `sourceRepo`; synced old-app notes never match). `until` = `main` or a sha on `main` after the checkpoint (any case); compare is paged (≤ 1,000 commits); first note = newest 50 (`truncated` = more exist; for the admin form, not built yet). Title date in Manila time. Publish notes in commit order: the newest published note is the checkpoint. Errors: bad/unknown `until` → `invalid-argument`; sha not on `main`, behind or diverged from the checkpoint, or too many commits → `failed-precondition`. 404 also covers a token that can't read the repo.

Secrets (Secret Manager, set before deploy): `BREVO_API_KEY`, `BREVO_FROM_EMAIL`, `GITHUB_TOKEN` (fine-grained, Contents read-only on `Oweeboi011/MMS-Official-Site`; release notes from `main` commits). Env: `APP_URL`, `BILLING_EXPORT_TABLE`, `EMAILS_ENABLED`. Not ported, replaced: `ogPrerender` by the Cloudflare Pages Function `functions/climbs/[id].ts`; `cspReport` by the client error log (open item 18, done).

Planned: sync (scheduled, old → new, phase 2). No payment gateway ([ADR 0007](../adr/0007-PAYMENTS-MANUAL.md)).

## Frontend → Firestore

`src/frontend/services/siteData.ts`: list / save (merge; blanked fields deleted) / delete for the collections in `src/frontend/data/siteSchemas.ts`, which mirrors the rules. Sign-in: `services/auth.ts` (email/password, Google popup, reset). Roles come from `users/{uid}.role`; admins are set in the console.

### Public reads (no sign-in, no SDK)

`src/frontend/services/publicData.ts` reads site content over the Firestore REST API with the web API key: `:runQuery` for `announcements` (`published == true`, newest `publishedAt` first; home reads 3, `/media/news` 30), `surveys` (50, shown open first), `officers` (`current == true`, 50, for Our story; every term, current first, 300, for Leadership only), and `GET siteSettings/site`. Rules allow these signed out; an unfiltered `announcements` query is refused. While waiting: settings blank, lists empty (no sample contacts to click). No answer (HTTP error, missing doc) → `content.ts` sample; network error or 5 s timeout → sample and the next page retries. One read per collection per page load. Live officers never mix with sample names: a body with no live officers is hidden. Tests run with Firebase blanked (`vite.config.ts` `test.env`). Hooks: `services/useSiteData.ts`; mapping: `data/liveContent.ts`; REST JSON: `lib/firestoreRest.ts`. Dev with `VITE_USE_EMULATORS=true` reads the emulator.

### Signed-in reads and writes (SDK, per service)

Each service writes exactly the fields its rule allows; the rule named is the contract (`src/backend/firebase/firestore.rules`).

| Service (`src/frontend/services/`) | Reads / writes | Rule |
|---|---|---|
| `registrations.ts` | create own registration (pending, unpaid); list own; cancel; edit mobile / emergency contact / health; donation pledge | `memberRegistrationIsHonest`, `memberIsCancellingOwn`, `memberIsUpdatingOwnDetails`, `memberIsUpdatingOwnPledge` |
| `uploads.ts` | Storage `payment-proofs/`, `*-uploads/` (own folder, create-only, ≤ 10 MB); append one unreviewed payment; set an upload field | `storage.rules`; `memberAppendsOnePayment`, `memberUploadsAreFiles` |
| `climbPrivate.ts` | read meetings / resources / participants (registrants); admins merge meetings + resources | `isRegisteredFor`; admin write |
| `feedback.ts` | create `feedback/{climbId}_{uid}` once, rating 1–5 | `feedback` create |
| `notifications.ts` | read own (userId + createdAt index); flip `read` | owner update `read` only |
| `releaseNotes.ts` | read published (status + publishedAt index) | signed-in read |
| `adminRegistrations.ts`, `dashboard.ts` | admins: list / update any registration, walk-ins, payment review, counts | `isAdmin()` |
| `siteData.ts` | admins: collection editor (`siteSchemas.ts`, `climbSchema.ts`, `releaseNotes.ts`) | per-collection rules |

Callables (`callables/`) are not called from the site yet; each gets a row here when its UI lands.

## External APIs

| API | Used by | Auth |
|-----|---------|------|
| Wikimedia Commons | `tools/fetch-images.mjs` (dev) | none |
| Open-Meteo forecast + geocoding | climb page weather (`services/weather.ts`), browser, only within 16 days of a climb | none (free, keyless) |
| AllTrails, Komoot, Google Maps embeds | climb page trail maps (`lib/trailEmbeds.ts`): https links on those hosts only | none |
| Cloudflare Pages | `wrangler` via `scripts/deploy.mjs` | `wrangler login` / `CLOUDFLARE_API_TOKEN` |
| Cloud Billing | `billingHardStop` | function service account |
| Brevo | Open Climbs emails (`email/sendEmail.js`) | `BREVO_API_KEY` (Secret Manager) |
