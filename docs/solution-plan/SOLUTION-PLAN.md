# Solution plan

> - **Purpose:** The delivery plan: what is being built, in what order, and what is waiting on whom.
> - **For:** Officers and leads · Owner (accounts, billing) · Developers
> - **In short:** Goals, open items, features, phases and risks. Every row matches an issue on the [project board](https://github.com/users/Oweeboi011/projects/2), so status here and there agree.

How we deliver the MMS site and what it must do. Why: [ADRs](../adr/). What it is / how to run: [guides](../guides/).

**Contents:** [Goal](#goal) · [Open items](#open-items) · [Leads input](#leads-input-2026-11-05) · [Features](#features) · [Architecture](#architecture) · [Open Climbs migration](#open-climbs-migration) · [Gaps](#gaps-ui-vs-backend) · [Plan review](#plan-review-2026-11-09) · [Payments](#payments) · [Media](#media) · [Hosting & billing](#hosting--billing) · [Quality harness](#quality-harness) · [Content needed](#content-needed-from-mms) · [Recommendations](#recommendations--enhancements) · [Risks](#risks--challenges)

## Goal

Replace metropolitanms.org (Google Sites) with a site MMS runs itself, **₱54–₱100/month hard cap** ([ADR 0001](../adr/0001-HOSTING.md)): public info pages (live), Open Climbs registration + payments + tracking (officers stop chasing balances), member accounts, officer admin.

## Open items

**Refund recording ([#153](https://github.com/Oweeboi011/MMS-Official-Site/issues/153)):** Refunds are recorded by an authenticated server callable that authorizes the climb manager, rereads the registration in a transaction, and caps refunds at verified payments minus earlier refunds. Rules reject direct client changes to refund history. The audit event is written in the same transaction. Legacy payment totals count only when no itemized payment history exists. Climb admin, Treasurer, Finance and closeout now total balances per active registration from verified payments less refunds; an overpayment cannot cover someone else’s balance.

**[#626](https://github.com/Oweeboi011/MMS-Official-Site/issues/626) Account details:** The admin account dialog flags missing identity and membership fields without blocking edits. **Missing details (2026-12-21, owner):** Admin → Users and Members flag each account's missing fields (name, real email, account type; for members stage, batch, and membership number when full-fledged) with a tile, a **Missing details** filter and a row note; Members CSV adds the column. Emails on the reserved `.invalid` domain count as missing (placeholders for roster imports). Admin climb pages show the payment QR image inline (own or MMS QR). Roster import of the 387-member directory (42 merges, 345 placeholder accounts) waits on owner confirmation and on placeholder-safe mailing and stats. Member-profile role summaries attach Leadership posts only by explicit account ID; unlinked names remain public but are not attributed to an account. Linking workbook entries to site accounts still requires verified identity; public card names alone are not enough.

Single tracker. Claude reads this before every commit and updates it in the same change.

**Board:** [MMS Official project](https://github.com/users/Oweeboi011/projects/2). Every item here, leads ask (L#), feature, recommendation (R#), risk, content row, plan-review action, parity todo and ADR is an issue on it (labels: `epic`, `phase:N`, `owner:*`, `requirement`, `recommendation`, `risk`, `content`, `parity`, `decision`, `plan-review`). Every issue sits under its phase issue (Phase 0 foundation … Phase 7 switch); none unparented. Issues assigned to someone else are theirs: hands off. New or changed row → same change updates its issue (close when done).

**#677 roster cutover:** Local rules require active matching owners for participant and RSVP writes; climbs and calendar events use stable roster IDs and retire claims on deletion. The importer verifies owners and applies each import atomically. The migration requires paused writes and explicit climb verification; legacy collisions need human resolution. Full cutover review, production migration and verification remain open. **Interim bridge (2026-12-19, owner ask):** production rules = previous ruleset + calendar-only ownership (entry fields, `rosterIsOwned`, `eventRosterOwners` for calendar entries, `appointed` officers); RSVP, participant, climb and registration rules unchanged. 33 calendar rosters claimed; 5 calendar/climb collisions (Kinabalu, Timbak-Tabayoc, Kibungan, Bakun, Nasugbu) got their own `{date}-event--{entryId}` rosters; their old ids stay with the climbs' Notify me RSVPs. 14 unsaved planned samples reserved for `sample--{id}` so **Edit event** on a sample saves. Rollback: re-release ruleset `812daadd-3b26-4b6a-bfb0-d5d35a030b02`.

**Account operation recovery:** Local corrections and account deletions share a durable lock, and uncertain Auth or purge outcomes require guarded operator recovery. Other Admin SDK writers do not yet all share that lock; review their concurrency and the cutover before release. Nothing has been deployed.

**Registration uniqueness:** Local account registrations and walk-in links use atomic per-account, per-climb claims. Private climb access checks the current claimed registration rather than an asynchronous roster. Unexpected duplicates are retained and reported for manual reconciliation. Migration blocks on duplicate, mismatched and unverified legacy roster records and requires paused writers. Client rules reject cross-climb moves; a safe administrative correction procedure is still needed. Review privileged writers, asynchronous denormalization, prerequisite enforcement and the coordinated cutover before release; nothing has been deployed.

**Fee correctness:** Local self-registration requires a verified member account for member pricing. Server calculations now apply guest-only fees and shared-service splits consistently with the frontend and use current payable amounts for training session totals. The finance refresh reads one additional private document per active climb with a shared fee; assess this against the cost cap. Fee privacy, existing snapshots and the coordinated rollout remain open.

**Climb operations ([#153](https://github.com/Oweeboi011/MMS-Official-Site/issues/153)):** Locally, the per-climb admin page separates unverified payments from verified cash, validates expense rows, and labels the full CSV as confidential. The per-climb roster loader no longer caps the admin roster, CSV or climb-day sheet at 500 records; the cross-climb recent list is unchanged. The sheet gives confirmed and pending people, including guests, their own paper check-in rows. It is not a digital attendance register or an LGU manifest; the LGU fields remain unconfirmed.

**[#709](https://github.com/Oweeboi011/MMS-Official-Site/issues/709) Closeout:** The local flow saves both reports, actual attendance, dates, location, itinerary, feedback and handover without overwriting the plan. Saves are revision-bound and exact retries do not duplicate filings. ExeCom reviews the displayed immutable filing, not a later one. A weekly retry preserves a previously read reminder and skips a newly filed report. Historical missing reports use manual follow-up; Training, cancelled and postponed climbs are excluded. The ExeCom handover deducts verified net MMS income (partial payments allocated proportionally across fee lines); unpaid expected income does not reduce cash handed over (owner decision, 2026-12-20; [ADR 0023](../adr/0023-MMS-INCOME-AT-CLOSEOUT.md)). Continue the agreed off-site reporting and funds handover until release. ExeCom must confirm the proposed seven-day deadline, reminder cadence, filing authority and historical rollout. ExeCom reviews Open Climbs and oversees all MMS programs; TCom performs the detailed training audits.

**[#702](https://github.com/Oweeboi011/MMS-Official-Site/issues/702) Email delivery:** Local changes report skipped welcome mail, reject release-note jobs while email is disabled, surface missing credentials, and omit recipient addresses and provider responses from affected logs. Transactional thank-you claims hold uncertain attempts instead of retrying automatically. Release-note jobs are marked uncertain when claimed; interrupted legacy jobs without an outcome, missing jobs and partial sends are held, with failed-recipient records protected from client access. Rules protect their note's delivery state. A safe operator reconciliation workflow, retention for the new records, and review of legacy jobs and completion markers are still needed. Assess the extra registration reads, writes and trigger invocations against the cost cap before enabling email. Nothing is deployed.

**Audit corrections (local only):** Member balances, receipts and the day sheet deduct refunds from non-rejected payments. The split editor checks current payments and refunds transactionally. Matching refund request retries do not duplicate the audit or refund; after reopening the form, check history first. Review privileged direct payment writes before rollout. Closeout snapshots use stored climb dates in Manila time and flag unresolved prices without dropping known subtotals. Missing or ineligible filing assignments escalate to admins, including at reminder time. Unrelated Training edits preserve newer schedules; conflicting fee edits require a reload. An unreadable Training price suppresses the affected payment reminder, not unrelated climbs, paperwork or closeout reminders.

**Legacy writers (local only):** Account moves and bulk legacy imports are now read-only comparisons. They cannot maintain current registration claims, Training prerequisites or delivery holds. A cross-account history transfer still needs verified identity and owner-reviewed reconciliation.

The release-note worker renders the published content read in the claim transaction, never a replacement draft. It distinguishes a queued job that stopped before any send (disabled, missing credentials, unpublished or deleted note) from an interrupted claim: only the known-unsent job is retryable. It records the job outcome and the note's completion together. A failed final write holds delivery for review; a redelivered event does not change a finished job, and a completed note cannot queue another mailing.

**[#701](https://github.com/Oweeboi011/MMS-Official-Site/issues/701) Training:** Locally, the calendar editor links to a Training record and explicitly marks a BMCM session as BMC Proper. Session fees and standalone Training schedules are written to private documents; the public snapshot excludes them. Open Climb pricing and expected attendee expenses stay public. Training editors, linked events, registrations, payments, Finance and reminders read the applicable schedules. A denied fee read leaves the registrant's recorded history available, not a current quote. For a verified later intake, the rules check the approved BMC Proper session, its owned roster and attended row for the same account before creating a registration or linking it to another account. Verified BMCM intakes are exempt; existing registrations aren't rewritten.

My climbs lists account-linked Training speaker and officer assignments separately from trainee registrations. Session fee estimates require an authorized read, unlike public expected expenses. A cancelled Training record remains available for details but must not solicit payment. If fee details fail to load or no published record is available, confirm enrollment and payment with TCom before paying. Verify the assignment links, roles and fee guidance after release.

The migration dry run and emulator rehearsal preserve standalone fee lines, calendar fee text, registration snapshots and expenses and stop on conflicting copies. TCom must confirm the actual intake mappings, alternate hike and unlinked trainee dispositions. Legacy public records still need the paused-write cutover, final candidate checks and production verification. Do not apply in production yet; see [Deployment](../guides/DEPLOYMENT.md#training-fee-migration-rehearsal-only).

**[#710](https://github.com/Oweeboi011/MMS-Official-Site/issues/710) Site workflow:** Admins open **Anatomy of the MMS Site** from My account, below User accounts, or from System. Six topics plus the **Page guide** replace one tab per diagram. The guide covers the public, account, activity and admin routes, including standalone help, privacy, surveys, search, credits and Insights pages. **Climbs** opens a merged lifecycle: plan, publish, register, track seat status separately from payment verification, prepare the field copy, then submit both reports and hand over remaining funds to ExeCom. **Training** starts with the BMCM trainee journey: registration, fee, participation, completion, induction, oath and an admin’s full-membership update. Nested diagrams explain attendance gaps, registration/payment outcomes, calendar-session rosters, Training Climbs, merchandise receipts, account setup and committee task cycles. Detailed steps label manual work, automation and fields to update. The Open Climb closeout flow is implemented locally under [#709](https://github.com/Oweeboi011/MMS-Official-Site/issues/709); no permissions or activity processing change, and nothing has been deployed.

**#710 audit follow-up:** Added explicit branches for BMCM applicants blocked by the member-only Training Climb registration gate, disabled/closed Open Climb registration, failed or duplicate registration checks, offline walk-ins, participant cancellation, postponed/cancelled closeout, and missing-report follow-up. Session fee estimates and expected expenses are distinguished from actual payment and cost records. The Site Map separates new-registration intake from existing-account writes, marks preview-only registration and existing-account actions as read-only, and marks email/reminder status **Not verified here** because deployed settings are not exposed to the browser. Read-only previews block registration and Notify me and link visitors to the canonical site. The climb-day sheet's Present boxes are paper-only, one per person, including guests; #709's local closeout adds roster-based digital attendance while preserving IDs rather than copying contact details. TCom must confirm the BMCM applicant route; ExeCom must confirm exception closeout requirements. Production release and smoke checks remain.

The lifecycle, closeout drill-down and committee review guidance distinguish general Finance net from the ExeCom handover: only collected MMS income is deducted alongside refunds and actual expenses.

| # | Item | Owner | Blocks |
|---|------|-------|--------|
| 1 | [#28](https://github.com/Oweeboi011/MMS-Official-Site/issues/28) MMS Google Cloud billing account; move `mms-official-site-513809` to it, recreate budget there. Interim (2026-11-06): on Owee's "Owee Billing Main" with budget `mms-official-site hard stop` (US$1.70, this project only → `billing-budget`). MMS Gmail owner invite pending; once a member, switch Auth Google support email to it | MMS Gmail owner, Owee | Open Climbs phase 1 |
| 2 | [#29](https://github.com/Oweeboi011/MMS-Official-Site/issues/29) ~~Grant **Project Billing Manager** to `729371585953-compute@developer.gserviceaccount.com` (hard stop can't unlink billing without it)~~ (done 2026-11-06) | Owee | — |
| 3 | [#30](https://github.com/Oweeboi011/MMS-Official-Site/issues/30) ~~Merge PR #2, release v1.0.0~~ (done 2026-11-05) | Owee | — |
| 4 | [#31](https://github.com/Oweeboi011/MMS-Official-Site/issues/31) Accept Namecheap push (MMS account), auto-renew on (expires 2027-01-05); add Owee as Cloudflare Super Administrator | MMS Gmail owner | Domain safety |
| 5 | [#32](https://github.com/Oweeboi011/MMS-Official-Site/issues/32) ~~Cloudflare API token + account id → repo secrets~~ (done 2026-11-10): CD run deployed the preview from Actions | MMS Cloudflare owner | |
| 6 | [#33](https://github.com/Oweeboi011/MMS-Official-Site/issues/33) Firebase console/CLI reachable from company laptops | Owee | Phase 1 |
| 7 | [#34](https://github.com/Oweeboi011/MMS-Official-Site/issues/34) Old project's password hash parameters (private, never in repo/chat). | Owee | Phase 2 |
| 8 | [#35](https://github.com/Oweeboi011/MMS-Official-Site/issues/35) Brevo account owned by MMS; SPF/DKIM for `metropolitanms.org` | MMS | Phase 4 |
| 9 | [#36](https://github.com/Oweeboi011/MMS-Official-Site/issues/36) ~~`npm audit` moderates (minimatch via eslint, undici via wrangler)~~ (done 2026-11-09: `overrides.minimatch ^11.0.1`, audit 0 site + backend; drop the override once eslint ships minimatch 11) | dev | — |
| 10 | [#37](https://github.com/Oweeboi011/MMS-Official-Site/issues/37) Open Climbs feature parity: 4 `it.todo` left (2026-11-10) in `tests/parity/open-climbs.test.ts`, each blocked on an owner item: old-account sign-in (hashes, item 4 / #34), registration + status emails and release-note email send (Brevo, item 8 / #35), cancellation policy page (refund policy, #125). Repo review 2026-12-02 added 3 (accommodation, service sharing, self-paid fees): done 2026-12-09 with the old app's Nov 22–27 changes (balances from current fees, guests on registrations + seats by headcount, per-guest fee exclusions, officer edit of a registration; PRs #647, #648, #649; #648 and #649 never reached `development` and were recovered 2026-12-14 in `fix/recover-stranded-work`). Counts are people and balances itemised (2026-12-09). Save draft on Submit Payment, med cert when paying flagged fees and itemised balances done 2026-12-09. Still to port: finisher-certificate flag on the day sheet. Everything else has a real test | owner | Switch |
| 11 | [#38](https://github.com/Oweeboi011/MMS-Official-Site/issues/38) Content from MMS ([below](#content-needed-from-mms)). Preview banner removed 2026-12-09 (main site; `previewNotice = ''`) | officers | Real content |
| 12 | [#39](https://github.com/Oweeboi011/MMS-Official-Site/issues/39) ~~SDLC setup~~ (done 2026-11-05; release PR automation 2026-12-19): `development` default branch; `development` + `main` protected (PR, Quality Gates required, no force push, admins included); `production` environment needs Owee approval, protected branches only; after a successful preview deploy, CD opens a draft `development` → `main` PR if none is open | Owee | — |
| 13 | [#40](https://github.com/Oweeboi011/MMS-Official-Site/issues/40) Leads: who is TCOM + notification recipients (by role); official FB page URL; is Viber a must (likely paid)? | leads | L2 |
| 14 | [#41](https://github.com/Oweeboi011/MMS-Official-Site/issues/41) Leads: real active-member count + recent climb photos with consent; ITI + expected expenses per upcoming climb; who approves reviews | leads, climb officers | L4, L5, L6 |
| 15 | [#42](https://github.com/Oweeboi011/MMS-Official-Site/issues/42) Officers confirm glossary wording (`src/frontend/data/glossary.ts`) and the new hero line | officers | — |
| 16 | [#43](https://github.com/Oweeboi011/MMS-Official-Site/issues/43) MMS Google Forms (MMS Gmail) for all surveys incl. joiner experience; add each form link in Admin → Surveys | officers | L6, L7 |
| 17 | [#44](https://github.com/Oweeboi011/MMS-Official-Site/issues/44) Officers confirm climb-finder rules + tips (`climbFinder` in `content.ts`) and rate climbs marked "Not yet rated". Difficulty bands decided 2026-11-09 (owner): 1–2 Easy, 3–4 Moderate, 5–9 Advanced, as the old app's badges; the finder's suggestions follow them | climbs committee | L7 |
| 18 | [#45](https://github.com/Oweeboi011/MMS-Official-Site/issues/45) Ported Open Climbs functions refactored under the complexity limits (2026-11-11); the warn-only override is removed, so the limits are now lint errors. ~~Replace `ogPrerender` + `cspReport`~~ (done 2026-11-09): per-climb link previews = Cloudflare Pages Function `functions/climbs/[id].ts` ([#185](https://github.com/Oweeboi011/MMS-Official-Site/issues/185)); CSP violations go to the client error log (item 30) | dev | Phase 3 |
| 19 | [#46](https://github.com/Oweeboi011/MMS-Official-Site/issues/46) ~~Phase 1 finish~~ (done 2026-11-08): Google sign-in on (support email Owee's Gmail for now, item 1). Brevo secrets are placeholders until Phase 4 (item 8); `GITHUB_TOKEN` is a fine-grained PAT: renew before its GitHub expiry | Owee | — |
| 20 | [#47](https://github.com/Oweeboi011/MMS-Official-Site/issues/47) **CORS applied 2026-11-11** (`tools/admin/apply-storage-config.mjs`; prod, apex, preview, localhost). Left: lifecycle: apply `storage-lifecycle.json` with `--lifecycle` (`gcloud storage buckets update gs://mms-official-site-513809.firebasestorage.app --lifecycle-file=… --cors-file=…`; gcloud blocked on company network). Officers pick retention: file says 730 days, [SECURITY](../guides/SECURITY.md#privacy-ra-10173) says medical certs + receipts 90 days after the climb | Owee, officers | Phase 3 (uploads) |
| 21 | [#48](https://github.com/Oweeboi011/MMS-Official-Site/issues/48) ~~Firebase web app + hardening~~ (done 2026-11-09). Web app `1:729371585953:web:3bc72ba88bd5b127fd2fe0`; `services/` (Firebase lazy-loaded on `/account/*` + `/admin`, sign-in email + Google, CRUD); repo **Variables** `VITE_FIREBASE_*` + `VITE_APP_CHECK_SITE_KEY` set (CD builds get them); preview host authorized for sign-in; web API key restricted to the site's referrers ([DEPLOYMENT](../guides/DEPLOYMENT.md#firebase-web-key--app-check); Firestore ignores key restrictions, rules guard it); **App Check** registered (reCAPTCHA Enterprise / Fraud Defense, token 1 day), **monitor mode only**: enforcement per service later (R7). Owner accepted Enterprise pricing 2026-11-09 (free 10k checks/month, then a US$8 tier that would trip the hard stop; see risks) | dev, Owee | — |
| 22 | [#49](https://github.com/Oweeboi011/MMS-Official-Site/issues/49) ~~Site data in Firestore~~ (done 2026-11-09, PR #186). **Decided 2026-11-08: all site data in Firestore.** Built: `announcements` (drafts hidden), `officers`, `surveys`, `siteSettings` (contact, socials, notices), `siteStats` (daily `refreshSiteStats`); rules + emulator tests, index; deployed 2026-11-09. **Public pages read them (2026-11-09):** Firestore REST, no SDK on first load (`services/publicData.ts`, `useSiteData.ts`): announcements, surveys, Execom on Our story, all officers + past terms on Leadership, settings in nav banner, footer, join, gallery. Empty collection or no `siteSettings/site` → `content.ts` sample stays; once `siteSettings/site` exists its blanks stay blank; live officers never mix with sample names. Follow-ups tracked elsewhere: officers enter confirmed content in `/admin` (item 11; no bulk seed of sample data); `siteStats` on home waits on the "active members" definition (item 14, L4); search index stays static ([plan review](#data)) | dev | Phase 3 |
| 23 | [#50](https://github.com/Oweeboi011/MMS-Official-Site/issues/50) MMS-owned GCash / bank receiving account + its QR (not a personal wallet); who verifies receipts per climb ([ADR 0007](../adr/0007-PAYMENTS-MANUAL.md)). **2026-12-15 (owner): MMS QR for all payments** ([ADR 0019](../adr/0019-MMS-PAYMENT-QR.md)): admins upload it in Site settings → Payment (replace any time); climbs and merch without their own GCash use it. Climbs that have their own GCash keep it (owner 2026-12-15: 9 prod climbs); the rest use the MMS QR. Left: upload the MMS QR; who verifies | treasurer, officers | Phase 5 |
| 24 | [#51](https://github.com/Oweeboi011/MMS-Official-Site/issues/51) Site data collections ([audit](#gaps-ui-vs-backend)): `inquiries`, `reviews`, `faqs`, `glossary`, `media`, plus leadership (`officers` by body + past terms, `committees`, owner ask 2026-11-09) rules + tests built, deployed 2026-11-09. **Public pages read them (2026-12-01):** FAQs, committees page, glossary page, gallery photos and videos from `media` (admin-edited; sample stays until entered, never mixed; snapshot fallback includes them). **Mission and History text** now comes from officer entries (content page About MMS, BOT/ExeCom; Firestore rules deploy needed). **Home page numbers, top highlights, scrolling banner, join steps and journey cards** are editable in /admin Site settings (sample stays until entered). **Program pages (BMC, Open Climbs, outreach, SART; AMC, Outdoor Skills, First Aid, Leadership, Safety added 2026-12-02)**: intro, numbers, sections, checklist and call-to-action text editable in /admin Program pages (rules need a deploy). Training session dates live only in the calendar (event **Training course** field, 2026-12-02); each training page lists its upcoming sessions from it (rules deployed 2026-12-02). Still code-only: glossary tooltips (`GlossaryText`), `media` albums, climb finder, program pages and the other sample subpages. Left: seed, inquiry notification (item 13). Page bodies + mountains stay in code unless officers need to edit them | dev | Phase 3–6 |
| 25 | [#52](https://github.com/Oweeboi011/MMS-Official-Site/issues/52) ~~Release-note drafts: commit noise~~ (done 2026-11-11): merge commits dropped from drafts (they repeat the PR commits); `type:` prefixes still group when used, plain subjects go to Improvements | dev | — |
| 26 | [#53](https://github.com/Oweeboi011/MMS-Official-Site/issues/53) ~~**URL plan**~~ (decided 2026-11-09, [ADR 0008](../adr/0008-CLIMB-URLS.md)): schedule `/activities/open-climbs` (`?year=` for past years), `/climbs/:id`, `/climbs/:id/register`, `/account/climbs`, `/admin/climbs`; old `event/:id` → `/climbs/:id` at the switch | dev, Owee | — |
| 27 | [#54](https://github.com/Oweeboi011/MMS-Official-Site/issues/54) ~~**Environments**~~ (done 2026-11-09): local + CI = emulators; preview = prod Firebase, read-only build (`VITE_WRITES_ENABLED=false` from `deploy.mjs`; `siteData` refuses writes); never test data in prod ([DEPLOYMENT](../guides/DEPLOYMENT.md#branches--environments)) | dev | — |
| 28 | [#55](https://github.com/Oweeboi011/MMS-Official-Site/issues/55) **Backups**: daily Firestore backup schedule on `openclimbs`, 7-day retention, created 2026-11-11 (`firebase firestore:backups:schedules:list --database openclimbs`; data is small, cost cents). Left: restore drill once (`firebase firestore:databases:restore`) | Owee | Phase 2 |
| 29 | [#56](https://github.com/Oweeboi011/MMS-Official-Site/issues/56) ~~**Bundle budget vs Firebase SDK**~~ (done 2026-11-09: Firebase lazy-loaded on `/account`, `/admin`; budgets initialJs 120 KB gz; on-demand files ≤ 80 KB gz each, per file not total since 2026-11-09) | dev | — |
| 30 | [#57](https://github.com/Oweeboi011/MMS-Official-Site/issues/57) ~~CSP header~~ (done 2026-11-09): report-only shipped 2026-11-09 (`public/_headers`: self, Firebase/Google APIs, reCAPTCHA, Open-Meteo, trail + YouTube embeds, Cloudflare beacon) + `Permissions-Policy`. Preview clean (public pages + sign-in) → enforcing; violations logged as `csp` client errors, shown in admin Insights (replaces `cspReport`) | dev | Phase 3 |
| 31 | [#58](https://github.com/Oweeboi011/MMS-Official-Site/issues/58) ~~**Climb officer role**~~ (decided 2026-11-09, closed 2026-11-11): launch admin-only (few trusted officers hold admin; others get the LGU CSV from an admin). Phase 6: per-climb access via `climbInternal.officerEmails` in rules + tests (that climb's registrants, payments, docs only; RA 10173 least privilege) | dev | Phase 6 |
| 32 | [#59](https://github.com/Oweeboi011/MMS-Official-Site/issues/59) **Privacy (RA 10173):** `/privacy` page live 2026-11-09 (old-app notice, version 2026-10-18; officers + DPO to approve); `/help` page live 2026-11-09 (old-app help adapted; registration topics appear when registration is switched on), consent text on registration + inquiry, retention per collection (inquiries, medical certs, receipts, `pageViews`, `failedRequests`, `auditLog`), data-export on request, DPO named | officers, dev | Phase 4 |
| 33 | [#60](https://github.com/Oweeboi011/MMS-Official-Site/issues/60) **Firestore free tier guard:** quota applies to the project's first database only ([Firebase pricing](https://firebase.google.com/docs/firestore/pricing)); `openclimbs` is the only one. Never delete it or add a second database | Owee | — |
| 34 | [#61](https://github.com/Oweeboi011/MMS-Official-Site/issues/61) ~~Admin scripts~~ (done 2026-11-09): `tools/admin` set-admin, grant-email-members, purge-admin-pageviews, seed-emulator ([DEVELOPER-GUIDE](../guides/DEVELOPER-GUIDE.md#sign-in--admin-local)); client no longer logs `/admin` + `/account` views. Backfills not ported (synced data has the fields) | dev | Phase 2 |
| 35 | [#62](https://github.com/Oweeboi011/MMS-Official-Site/issues/62) **Climb history per member** (owner ask 2026-11-09, planned): `refreshSiteStats` also writes private `memberStats/{uid}` (`climbCount`, `climbs` newest first, `lastClimbAt`; member + admins read, function-only write) from confirmed, non-no-show registrations on finished climbs; admin list sorted by climb count; member sees own log (replaces sample `passportStats`). Old-app history arrives with the sync (phase 2); pre-app climbs only if officers supply records | dev | Phase 4 |
| 36 | [#322](https://github.com/Oweeboi011/MMS-Official-Site/issues/322) **Content submissions** ([ADR 0010](../adr/0010-CONTENT-SUBMISSIONS.md)): officers submit page data at `/content`, reviewers publish; live. History: [#322 comment](https://github.com/Oweeboi011/MMS-Official-Site/issues/322#issuecomment-7351966699). Calendar entry fields use steps like the climb editor. A production-rules snapshot rejected a training-hike edit accepted by the released rules in an emulator. Left: human review and deployment of the released Firestore and Storage rules, then verify the event edit; officers enter real content (site map shows Sample copy pages); MMS confirms the rights table | dev, MMS | 3 |
| 37 | Sportfest scoreboard inside the site ([ADR 0011](../adr/0011-SPORTFEST-SCOREBOARD.md), owner ask 2026-11-12): built and live (v1.6.0), 2026 imported. Left: owner checks the scoring table against the Executive Order; retire the Vercel app on the owner's word | owner | — |
| 38 | [#352](https://github.com/Oweeboi011/MMS-Official-Site/issues/352) **Tasksboard** ([ADR 0012](../adr/0012-COMMITTEE-TASK-TRACKER.md)): `/admin/tasks` for admins and BOT/ExeCom/TCom; live. Checklist items can be assigned to a person; **Assigned to me** at the top of the page shows the signed-in person's counts and task cards with open sub-tasks, and the person filter includes checklist assignees (PR [#717](https://github.com/Oweeboi011/MMS-Official-Site/pull/717), not yet released). History: [#352 comment](https://github.com/Oweeboi011/MMS-Official-Site/issues/352#issuecomment-7351967417). Left: admins assign groups (0 holders), then run `tools/admin/backfill-group-members.mjs`; email reminders wait on Brevo ([#379](https://github.com/Oweeboi011/MMS-Official-Site/issues/379)); deleted names in history ([#457](https://github.com/Oweeboi011/MMS-Official-Site/issues/457)) | dev | — |
| 39 | [#511](https://github.com/Oweeboi011/MMS-Official-Site/issues/511) **Going / Interested on calendar activities** (owner ask 2026-12-01, [ADR 0013](../adr/0013-EVENT-RSVPS.md)): **Removed 2026-12-14** (owner: "we dont need the going and interested anymore", [ADR 0017](../adr/0017-REMOVE-CALENDAR-RSVPS.md)): no buttons, counts or Going in member profiles; trainees added by TCom only. `eventRsvps` stays for climb **Notify me**. Open: privacy notice line (DPO), clearing past answers. | Owee · DPO | — |
| 40 | [#514](https://github.com/Oweeboi011/MMS-Official-Site/issues/514) **Group chat** (owner ask 2026-12-01, [ADR 0014](../adr/0014-GROUP-CHAT.md)): `/chat`, committee rooms + admin-made groups, text and emoji reactions, kept 1 year (TTL). Open: privacy notice line (DPO), deploy rules + TTL. **Members only, admins too** (owner 2026-12-14, [ADR 0018](../adr/0018-CHATS-MEMBERS-ONLY.md)). | Owee · DPO | — |
| 41 | **Mountains database** (owner ask 2026-12-02, [ADR 0015](../adr/0015-MOUNTAINS-DATABASE.md)): top 200 peaks in `mountains`, refreshed weekly from Wikipedia (`refreshMountains`), admin-rated type and trail class, MMS next and past climbs per peak. Open: deploy rules then function; Climbs Committee to rate peaks 101–200. | Owee · Climbs Committee | — |
| 42 | [#441](https://github.com/Oweeboi011/MMS-Official-Site/issues/441) **security.txt** live (contact: GitHub private reporting). Left: renew `Expires` before 2027-12-03; swap in the MMS mailbox once confirmed | dev, MMS | — |
| 43 | [#612](https://github.com/Oweeboi011/MMS-Official-Site/issues/612) **Members directory, profiles, leaderboards** (owner ask 2026-12-05): `/admin/members` (admins) joins accounts, climbs joined/led, BMCM attendance, talks (speakers by account), club posts (Leadership, unique name match) and experience (`listExperienceLevels`: level only, never the rest of memberDetails); top-5 boards; profile `/admin/members/<id>`. Left: should MMS members see boards or profiles (now admins only) | Owee | — |
| 44 | [#616](https://github.com/Oweeboi011/MMS-Official-Site/issues/616) **Internal access, finance, wrap, Leadership photos** (owner ask 2026-12-07): officer guide officers-only; `/finance` for admins, BOT, ExeCom, TCom (daily `financeSummary`, totals only, no names); task notes, checklist items and remarks wrap; Leadership photos superseded by item 45 (account links + opt-in). Refinements: admins' Refresh now, donations column. Rules and functions deployed 2026-12-08. **Team leader per climb** (owner 2026-12-14, who remits): `financeSummary.teamLeader`, column on `/finance`; admins click a climb → `/admin/climbs/:id` | Owee, officers | — |
| 45 | [#626](https://github.com/Oweeboi011/MMS-Official-Site/issues/626) **People cards linked to accounts** (owner ask 2026-12-08): Leadership officers (`officers.uid`) and committee heads (`committees.headUid`) pick an account in /admin (fills the name), like climb officers and speakers. Linked cards show the member's photo to signed-in viewers; publicly only when the member ticks **Show my photo on public pages** on My details (`memberDetails.publicPhoto`, consent; replaces #616's card pick). `syncPublicPhoto` keeps one public copy per member (`public-photos/{uid}`) on every linked card; `linkPublicPhoto` swaps it on relink; admin uploads kept. Members directory: club posts by account, name only as fallback. Rules, storage and functions deployed 2026-12-08. People cards and profiles show account batch and MMS roles to signed-in viewers; published Leadership batches and roles remain public. Default About cards share Leadership account links where known; the incorrect PRO link was removed. **Production issue 2026-12-18:** `getProfileFacts`/`getProfileClimbs` were 404 (never deployed); deployed 2026-12-18. **2026-12-19:** Leadership positions and terms moved into **Admin → Users → MMS roles** (one place per person, `officers` docs by `uid`); the Site content → Leadership tab is gone. Left: reconcile account links and public card synchronization; unlinked legacy `officers` rows need a `uid`; officers opt in | Owee, admins | — |
| 46 | [#631](https://github.com/Oweeboi011/MMS-Official-Site/issues/631) **Content audit: no hardcoded public copy** (owner ask 2026-12-09): footer prototype text removed; Our Story, Members, Conservation, Volunteer (About entry sections), Archives (media type Archive) and Special events (calendar type Special) now come from `/content` entries, sample until published, tracked in `/admin/sitemap`. Home block and section headings: Site settings → Headings (`headings`; rules deployed 2026-12-09). Mountains: static carousel removed (#635; live top-200 table stays). Pass 2 (#637): every subpage banner + card text, Videos, Open climbs, Member Login, More pages and join fine-print blocks now in Headings too (55 rows, rules cap 60, deployed 2026-12-09); sample fees replaced with "To be announced" (were invented amounts); search indexes published entries instead of the sample they replace; unused carousel photo dropped; program pages read cap 10 → 20; `/admin/sitemap` now judges program pages, Mountains and Member Login by their own data (were always "sample"). Prod data 2026-12-09: 18 climbs, 200 mountains, 18 published entries; no `siteSettings/site`, officers, committees, glossary, FAQs, media, surveys, program pages, announcements or reviews, so those pages still show sample copy. Left: admins and officers enter that data (`/admin`, `/content`; `/admin/sitemap` lists what is sample); footer credits line stays code (attribution). **Guest path (2026-12-09):** Join MMS leads with Climb with us first (free account → open climb) beside Ask about membership; 5 guest steps (Site settings `guestSteps`; rules deployed 2026-12-09, headings cap 80); dead `/#join` links (no membership email in prod) now go to the guest steps or the inquiry form. **Account nudges:** Free account card on climb pages (back to the climb after sign-up), Notify me when registration opens (eventRsvps interested; admins: Waiting for registration list + copy emails; no emails sent until Brevo), **Account first (owner 2026-12-09):** inquiries need a signed-in account (rules: `uid` = sender); climb pages ask for an account, no inquiry path for joining climbs. **Uploads:** one `putFile` path, real progress bar, error reason, 60 s stall limit | Owee, officers | — |
| 47 | [#644](https://github.com/Oweeboi011/MMS-Official-Site/issues/644) **Registration on this site** (owner 2026-12-09, [ADR 0016](../adr/0016-REGISTRATION-ON-THIS-SITE.md)): `VITE_REGISTRATION_ENABLED` on for production; signed in → Register, signed out → How to join. Edit climb as steps (side menu, one section, Back/Next); itinerary times one line. **Old app frozen 2026-12-09** (owner): final copy, old URL redirects here (ADR 0016). Old database + storage rules locked (no app reads/writes), its reminder job deleted. Open: item 32 texts, item 23 GCash, refund policy, Brevo emails, old passwords (#34) | Owee · officers · DPO | — |
| 48 | [#650](https://github.com/Oweeboi011/MMS-Official-Site/issues/650) **Merch pre-orders** (owner ask 2026-12-09, [ADR 0017](../adr/0017-MERCH-PRE-ORDERS.md)): /admin → Merch posts items (photos, price, sizes, deadline, optional climb); anyone signed in orders at `/merch/:id`, pays by GCash receipt in `/account/orders`; `/admin/merch/:id` verifies, pieces per size, CSV. `/finance` shows merch money per item, totals, per month, CSV and print (2026-12-09). Open: item 23 GCash, item 8 emails, item 32 DPO | Owee · officers | — |
| 49 | [#651](https://github.com/Oweeboi011/MMS-Official-Site/issues/651) **Auto announcements** ([ADR 0018](../adr/0018-AUTO-ANNOUNCEMENTS.md)): a climb first listed or merch first published posts one announcement with a link; home page shows merch on sale + latest announcements (What's new) | Owee | — |
| 50 | [#652](https://github.com/Oweeboi011/MMS-Official-Site/issues/652) **Club gear tracker** (owner ask 2026-12-14): `/gear` for admins, BOT, ExeCom, TCom: each piece of gear, how many MMS owns, who holds how many (out / in storage); each holder is a site account (picker; officers get names only via `listAccountNames`). Collection `gear`, officers read and edit. Live in v1.30.0, rules deployed 2026-12-14. Left: officers enter the inventory | Owee, officers | — |
| 51 | **Security review 2026-12-15** (external review): Nasugbu Zoom details removed from the public climb and snapshot (done); source maps off (PR #671); private uploads token-free and opened signed in; climb announcements refuse meeting links, passcodes and phone numbers; officer numbers members-only in climb contacts; download tokens removed from 320 old private files 2026-12-17 (`tools/admin/revoke-private-tokens.mjs`). Left: move Mt. Pulag officer number + Kibungan announcement number to contacts; App Check enforce for Storage + functions after console check; Zoom host changes passcode | Owee | — |
| 52 | **Training fees and expenses** (owner 2026-12-15, [ADR 0020](../adr/0020-TRAINING-FEES-AND-EXPENSES.md)): BMCM batch = Training record; session tag on fee and expense lines (step 1 done 2026-12-15); (2) TCom manages Training records: enrolments, payments, expenses, meetings, record edits; receipts and documents via `openTrainingFile` (logged); rules + function deployed 2026-12-15; (3) /finance Trainings table + per-session lines (fees picked, expenses), CSV session rows (2026-12-15); (4) calendar session page Fees card (session-tagged fee lines from its linked record) + expenses link for admins/TCom (local). (5) session meeting links + training materials, trainees on the roster only (`eventPrivate`; rules live 2026-12-19, app local). (6) officers and speakers who pay register on the record; listed officers skip Trainees only lines, role Speaker pays only Speakers pay lines (2026-12-20, browser + functions). (7) Finance **MMS income** column: guest fees + lines ticked MMS income (new member registration fee), expected from active registrations (2026-12-20; functions deploy needed). Members joining who aren't listed still owe Trainees only lines (needs a member-vs-trainee signal). No BMCM 2027 batch record yet: fee amounts needed from TCom. Local calendar editor can link sessions to records; legacy linking, lifecycle safety, fee privacy and cutover remain open ([#701](https://github.com/Oweeboi011/MMS-Official-Site/issues/701)). | Owee, TCom | — |
| 53 | [#677](https://github.com/Oweeboi011/MMS-Official-Site/issues/677) **Batch 2026 attendance into the trainee tracker** (owner sheet + poster 2026-12-15): `tools/admin/import-bmcm-season.mjs` with `data/bmcm-season-2026.json` (poster dates and places) makes 12 BMCM sessions and other 2026 poster events calendar entries (reusing matches); First and Second Major are the existing training climbs (tracker now shows training climbs as columns); puts 24 trainees on each session's Trainees list with the sheet's ticks. Dry run by default; names CSV kept out of the repo. **Run on prod 2026-12-15** (16 calendar entries, 336 trainee entries; 7 trainees without an account). Tracker refined 2026-12-15: compact S1… columns linked to session pages, status per trainee (Graduated / Behind = missed a required session already held / On track), filters, Oath taken tick (`traineeRecords.oathTaken`); click a name: wide modal with session-by-session progress, and for admins the account, membership, climbs and contact / emergency / health panel (officers: admins only, privacy); search (name or nickname), sort, per-session attended totals (⚠ held with none ticked), CSV (names + attendance), warning when no session is Required; nicknames for admins (audit-logged); site-wide tables compacted (CSS budget 23 KB); session pages show and tick who attended; `/training/bmcm` lists this year's completed sessions. Rules deployed and 2026 recorded 2026-12-15: all 24 graduated, Michael John An and Mark Anthony Batiancila oath taken; Mark's DepEd account merged into his Gmail account and deleted (owner). Left: Alternative Minor Hike date (skipped until known); which sessions are Required to graduate (set in the calendar editor); training climbs can't be required and show in the tracker for the current year only | Owee, TCom | — |
| 54 | [#692](https://github.com/Oweeboi011/MMS-Official-Site/issues/692) **Committee = admin; Contributor role** ([ADR 0021](../adr/0021-COMMITTEE-ADMINS-AND-CONTRIBUTORS.md)). After release: deploy firestore + storage rules, then functions, then `tools/admin/apply-committee-roles.mjs <backup> --apply` (16 accounts, confirmed 2026-12-17) | Owee | — |

**Leadership profiles (2026-12-18):** `/about/leadership` lists current ExeCom and TCom in their own sections, with **Upcoming leaders** for listed future terms and past leaders grouped per committee (**Past ExeCom leaders**, **Past TCom leaders**, …). Member cards show current MMS roles only, while profile modals show current and past roles with terms. Year-based terms use inclusive Manila years; expired terms move to the archive even if still marked current. Batch comes only from the linked account; stale `officers.batch` values are ignored. **Profile callables:** `getProfileFacts` and `getProfileClimbs` deployed to `asia-southeast1` on 2026-12-18 (were 404); verify signed-in cards.

**Audit backlog 2026-11-26:** 50 issues, [#415](https://github.com/Oweeboi011/MMS-Official-Site/issues/415) to [#464](https://github.com/Oweeboi011/MMS-Official-Site/issues/464), label `backlog:audit-2026-11` (19 corrections, 19 recommendations, 12 refinements: SEO and indexing, accessibility, performance, CI speed, docs checks, privacy). All on the board; #460 needs an owner decision. **2026-12-01:** corrections #416-#426 and #431/#433 built or closed (PRs #469-#472); open: #425 (CSP inline styles, needs a browser check of injected styles), #444 (needs the MMS Gmail owner's GitHub login). UI/UX sweep of all public pages at 390 and 1280 px: fixed page-wide sideways scroll on tables with glossary terms, `/help` link row, tap targets under 24 px, stacked section headings and shorter heroes on phones. No row each: filter by the label. **UI/UX audit 2026-12-15** (all routes, 1905 and 390 px, in Chrome): one gap between same-colour home sections (was two), narrow pages on the hero title's edge (were centred), management tables wider with row actions on one line, number headers right-aligned over figures (`DataTable num`), table selects no longer cover their arrow, members leaderboards aligned (1 talk, not 1 talks), broken photos fall back to initials, negative money −₱290 (one `lib/peso`), placeholder membership email never shown, long error text wraps on Insights, no stray ↗ under posters, account tabs one scrolling line on phones, Join buttons centred. **Navigation 2026-12-17:** breadcrumbs on every grouped page incl. climb, event, merch, register and account pages (replace the "← Admin" links); one workspace tab bar for officer and admin tools (Climbs · Tasks · Content · Finance · People · System, role-filtered, lazy); admin home = Climbs, site content editors moved to `/admin/site-content`; account tabs on What's new. Member profile = modal over the list (photo left, roles with terms, climb roles tally, no scrolling: 3 per list + See all).

**Waiting on MMS or the owner** (not code; there is no board issue for these since the board was cleared 2026-11-12):
Brevo account (item 8) · refund and cancellation wording · storage retention, 90 or 730 days (item 20) · App Check go-ahead · real officers, calendar, membership and trail content (items 11, 36) · MMS confirming the content rights table ([ADR 0010](../adr/0010-CONTENT-SUBMISSIONS.md)) · Google sign-in failure details (device, browser, error text) · a second Firestore database for a restore drill (item 33) · clearing the production preview banner and sample announcement (item 11).

**Crawl 2026-11-12** (preview, 58 pages, signed out): no overflow, broken images or error text; `/credits` lacked a heading (fixed). Signed-in pages and phone widths still need a manual look.

## Leads input (2026-11-05)

| # | Ask | Plan | Status |
|---|-----|------|--------|
| L1 | [#19](https://github.com/Oweeboi011/MMS-Official-Site/issues/19) Reuse Open Climbs capabilities | [migration](#open-climbs-migration); parity todos in `tests/parity` | planned |
| L2 | [#20](https://github.com/Oweeboi011/MMS-Official-Site/issues/20) Membership inquiry / climb joiner form; notify TCOM + ExeCom; Viber/text; or FB page chat | membership: MMS Google Form → email TCOM + ExeCom (₱0) · climb joiners: link to Open Climbs registration (no 2nd list) · "Message us" → FB Messenger link (₱0) · Viber/SMS out (paid, cost cap) | waiting on open item 13 |
| L3 | [#21](https://github.com/Oweeboi011/MMS-Official-Site/issues/21) Friendlier opener ("new hobby? join our hikes") | hero: "Your first summit starts here." + join copy (owner pick 2026-11-09, replaced "Looking for a new hobby?") | **done**, wording to confirm (item 15) |
| L4 | [#22](https://github.com/Oweeboi011/MMS-Official-Site/issues/22) Active members + recent climb photos on home | stats + photo strip on home, real data only | waiting on item 14 |
| L5 | [#23](https://github.com/Oweeboi011/MMS-Official-Site/issues/23) Join a climb → details (ITI, expected expenses) → join per climb | per-climb detail page; Join → that climb on Open Climbs; later native ([phases 3, 5](#open-climbs-migration)) | waiting on item 14 |
| L6 | [#24](https://github.com/Oweeboi011/MMS-Official-Site/issues/24) Review/feedback for past climbs, moderated | Google Form → officers approve → quotes block; later in-app rating | waiting on item 14 |
| L7 | [#25](https://github.com/Oweeboi011/MMS-Official-Site/issues/25) Joiner experience survey; recommend a climb to first-timers | "Joiner experience survey" on `/surveys` ("Form coming soon" until a real link); climb finder on `/activities/open-climbs`: rules by difficulty in `content.ts` (`climbFinder`) | built; waits on items 16, 17 |
| L8 | [#26](https://github.com/Oweeboi011/MMS-Official-Site/issues/26) Define BMCM, AMC, LNT, SART | tooltips (`GlossaryText`) + `/about/glossary` | **done**, wording to confirm (item 15) |
| L9 | [#27](https://github.com/Oweeboi011/MMS-Official-Site/issues/27) Not one long page on phone; summary home or search | each section has its own page (`/about` …); home shows 3 cards + "See all"; in-browser search `/search?q=` (`lib/search.ts`, `data/searchIndex.ts`), Search link in nav | **done** |

## Features

P1 = launch · P2 = soon after · P3 = later. Open Climbs parity list: `tests/parity/open-climbs.test.ts`.

| Who | Feature | P |
|-----|---------|---|
| Guest | Public pages | done |
| Guest | Climb schedule from DB (fees, trail class, slots left) | 1 |
| Guest | Register: contact, emergency contact, waiver, medical cert (major). Needs a free site account (Google / email), **not MMS membership**; guest fee via `memberType: joiner` (owner decision 2026-11-09). **Slice 1 built 2026-11-09, behind `VITE_REGISTRATION_ENABLED` (off until the switch, owner decision):** `/climbs/:id/register`: sign-in, details, emergency contact, health, experience, guest/member, fee breakdown (guest fee + optional extras), waiver + typed signature, privacy consent (old-app texts, version 2026-10-18; officers + DPO to approve, item 32); writes the old-app registration shape. **Slice 2 (My Climbs, `/account/climbs`):** registrations, status, total / paid / balance, self-cancel until the climb is over with the DRAFT refund policy shown (#125). **Slice 3 (pay + documents, in My Climbs):** GCash name / number / QR from the climb (admin editor), amount + receipt upload (photo/PDF < 10 MB, `payment-proofs/`) appended as one unreviewed payment; required documents (registration form, medical cert, permit, signed waiver) toggled per climb with template links, uploaded once each. Receiving account must be MMS-owned (item 23). **Slice 4:** slots left / 'Full · waitlist' on the schedule, climb and register pages (the `onRegistrationCreated` function already waitlists past capacity), photos shrunk to 1600 px JPEG before upload, sent receipts listed, printable signed waiver (`/account/climbs/:id/waiver`). Next: pledge / donation drive, edit details after submitting, rate a climb | 1 |
| Guest | Pay by GCash / QR Ph transfer, upload receipt, officer verifies; confirmation email | 1 |
| Guest | **Completed + past climbs** ([#191](https://github.com/Oweeboi011/MMS-Official-Site/issues/191), owner ask 2026-11-09): Open Climbs shows this year's upcoming and completed climbs; every past year recorded in `climbs` and browsable by year (old app via sync; pre-app climbs entered by admins from officer records). Decided 2026-11-09: completed = over (`isClimbOver`) and not cancelled; year = calendar year, Manila; cancelled hidden from public lists; postponed stays upcoming, tagged; upcoming soonest first, completed newest first; completed card = mountain, date, trail class only ([CONTEXT](../guides/CONTEXT.md#climbs), URLs [ADR 0008](../adr/0008-CLIMB-URLS.md)). **Built 2026-11-09:** live list, completed this year, past-year picker (`data/climbs.ts`, `useClimbSchedule`) | 1 |
| Guest | **Share a climb** ([#185](https://github.com/Oweeboi011/MMS-Official-Site/issues/185), owner ask 2026-11-09): Facebook (sharer link), Messenger (phone share sheet only; decided 2026-11-09: no Facebook App ID, desktop gets Facebook + Copy link), Instagram story (generated 1080×1920 story image via the phone share sheet; no web link opens Stories). Link previews need per-climb Open Graph tags (item 18). **Built 2026-11-09** on `/climbs/:id` (`ShareClimb`, story image `lib/storyImage.ts`); link previews still wait on item 18 | 1 |
| Guest / member | Sign in (Google / email; no SMS) · my registrations + receipts | 1 |
| Member | ~~Profile (batch, tribe) · climb log / passport~~ (done 2026-11-10, [#78](https://github.com/Oweeboi011/MMS-Official-Site/issues/78)): `/account/details` edits `memberDetails` (contact, emergency, health, experience, Sportsfest tribe; free-text BMC batch dropped 2026-12-03 for the admin-set Batch (year) of the Four Tribes; 2026-11-11: full name, nickname and a private profile photo in `profile-photos/{uid}/`, visible to the member and admins only; 2026-12-02: new uploads go to `member-photos/{uid}/`, seen by signed-in members beside the name in chats and tasks (2026-12-08, [#623](https://github.com/Oweeboi011/MMS-Official-Site/issues/623): also trainee lists, speakers, committees, registrations, trainee tracker, Admin → Members; initials when there's no photo), never public; older photos stay private until re-uploaded. DPO: add to the privacy notice); climb log on My Climbs | 2–3 |
| Climb officer | Climbs CRUD · participants paid/pending/unpaid · verify receipts · LGU CSV. Climb editor in `/admin` built 2026-11-09 (`data/climbSchema.ts`: details, dates, status, postpone, stats, packing, photos, map links); fees, climb officers (name + role), itinerary, multi-route maps added (row editor `RecordsInput`, `data/records.ts`); left: payment QR + required docs (with registration), officer emails (`climbInternal`, item 31). **Per-climb registrations built 2026-11-09** (`/admin/climbs/:id`, from the Climbs editor): registrants, status change, verify / reject each payment (reviewer + time stamped, amountPaid and paymentStatus rolled up as the old app), receipts, documents, LGU / jump-off CSV (formula-safe). Admins only until item 31. **Walk-ins** (no account; cash recorded as a verified payment), **officer notes**, **all registrations** (`/admin/registrations`: newest 300, search, status filter, CSV) added. **Pre-climb meetings + resources** editor (climbPrivate; registrants-only section on the climb page shows them with the participant list the functions publish). 2026-12-03: training climbs (BMCM, members only, on the BMCM page; [#597](https://github.com/Oweeboi011/MMS-Official-Site/issues/597)), every calendar event its own page (`/events/:id`), BMC season table built from the calendar, sample BMCM session details (placeholder, marked sample); 2026-12-04: training session agenda, speakers (MMS or outside), Trainees list (organizer roster, names members-only, `eventParticipants`), edit on the event page, collapsible training sections; TCom trainee tracker `/training/trainees` (attendance ticks, required sessions, ready, oath-taking pick; `traineeRecords`), event side panel, + Training climb from Add event; itinerary reuse, "Start from an earlier climb to this mountain" ([#590](https://github.com/Oweeboi011/MMS-Official-Site/issues/590)). Left: refunds, split payments, documents ZIP, climb-day sheet | 1 |
| Climb officer | Post-climb expense report | 2 |
| Admin | Announcements · roles | 1 |
| Admin | In-app content editing · treasurer summary | 2 |

Out of scope: store, mobile app, chat.

**Before payments go live:** MMS receiving account + QR (item 23) · privacy notice + refund policy approved · security rules tested · end-to-end test climb with real ₱20 payments.

## Architecture

As built + target: [ARCHITECTURE](../guides/ARCHITECTURE.md) (system, layers, roles). Data: [DATA](../guides/DATA.md). Security/privacy: [SECURITY](../guides/SECURITY.md).

## Open Climbs migration

Every feature of [mms-open-climbs](https://github.com/Oweeboi011/mms-open-climbs) at `www.metropolitanms.org` ([URLs](../adr/0008-CLIMB-URLS.md)), on new Firebase project `mms-official-site-513809` (owners: MMS Gmail primary + Owee). Same users, nobody re-registers. No shared resources; old site stays until retired (2027). Why: [ADR 0005](../adr/0005-OPEN-CLIMBS-FIREBASE.md).

| Layer | Old `mms-open-climbs` | New |
|---|---|---|
| Frontend | JSX SPA, Firebase Hosting | this repo (TSX), Cloudflare Pages |
| Accounts | Firebase Auth | new Auth; users copied **with password hashes** |
| Data / files | Firestore `openclimbs`, Storage | same shapes; **one-way sync old → new** |
| Rules, indexes, functions | old repo | copied to `src/backend` |

**Interim climbs copy (2026-11-10):** `tools/admin/copy-old-climbs.mjs`, run by the owner, puts the old app's climbs on the new site (same ids) before the full sync exists.

**Sync (until switch):** scheduled function in the new project every 15 min; read-only service account on old project (Secret Manager). Users `listUsers` → `importUsers` (scrypt params); Firestore upsert where `updatedAt` > last sync, deletes mirrored, logs not synced; Storage copied by path. New site writes **off** (`VITE_WRITES_ENABLED=false`) and email triggers off — no double emails.

**Site cutover:** Registration, payments and account work use `https://www.metropolitanms.org` only. The retired app redirects old links there ([ADR 0016](../adr/0016-REGISTRATION-ON-THIS-SITE.md)). Generated MMS links no longer need an `APP_URL` setting.

| # | Phase | Done when |
|---|---|---|
| 0 | Decide (ADR 0005 accepted 2026-11-05) | laptop check (open item 6) |
| 1 | Project: hard stop (interim Owee billing, open item 1), Auth (email + Google, domain www), Firestore asia-southeast1 + Storage us-east1 (no-cost bucket), rules/indexes/functions here (emails off). Live 2026-11-08: DB `openclimbs`, Firestore + Storage rules, indexes, Auth email/password + Google, domain www, all 21 functions (emails off). **Done**; billing move still open (item 1) | rules + functions tests pass on emulator; functions deployed |
| 2 | Sync: first full copy | counts match; an existing user signs in |
| 3 | Public read: schedule, event page | matches old site |
| 4 | Accounts: log in, reset, My Details, My Registrations, notifications | existing users see their data |
| 5 | Register: form, waitlist, fees, waiver, GCash proof, docs, pledge, feedback | e2e on emulator |
| 6 | Admin: dashboard, climbs, detail/day sheet, registrations, payments, expenses, donations, users, analytics, insights, release notes | parity todos = 0 |
| 7 | Switch | one real climb run on new site |

Port rules: port, don't redesign (same Firestore shapes) · JSX → TSX per file · tests move with code · old docs: copy what applies, delete rest.

## Gaps: UI vs backend

Checked 2026-11-08; updated 2026-11-09: public pages read site content (item 22), collections still empty so sample content shows.

| Shown in UI | Source today | Backend | Plan |
|---|---|---|---|
| Open climbs list | `climbs` (sample `openClimbs` only while none) | `climbs` | **reads Firestore** (18 in prod, 2026-12-09) |
| Announcements / news | `announcements` | new `announcements` | **reads Firestore**, sample fallback (item 22) |
| Officers, contact person, socials, preview notice | `officers`, `contactName`, `contactPhone`, `socials`, `previewNotice` | new `officers`, `siteSettings` | **reads Firestore**, sample fallback (item 22) |
| Member stats (home, passport) | `stats`, `passportStats` | new `siteStats`, computed from `users`, `registrations` | UI waits on item 14 (which number is "active members"); passport = per member, item 35 |
| Surveys, membership inquiry (L2) | Google Form links | new `surveys` (links only), **read by `/surveys`** | answers stay in Google Forms (₱0) |
| Climb reviews (L6) | not built | `feedback` (ratings), no approval flow | phase 5 + approval field |
| Mountains, glossary, climb finder, search | `mountains` (ADR 0015), `glossary`; finder + search static | `mountains`, `glossary` | finder + search stay static |

**Data audit (2026-11-09).** Old-app parity complete: all 14 Firestore collections the old app uses (`users`, `climbs`, `climbPrivate`, `climbInternal`, `climbExpenses`, `registrations`, `memberDetails`, `notifications`, `feedback`, `pageViews`, `failedRequests`, `auditLog`, `releaseNotes`, `releaseNoteEmailJobs`) and all Storage paths have rules here. Donations live on `climbs.donationDrive` + registrations, refunds on registrations (no own collection). Site data added for this site (open item 24, rules + emulator tests built 2026-11-09):

| Data | Today | Collection |
|---|---|---|
| Membership inquiries (L2) | Google Form | `inquiries`: guest create (bounded; App Check, item 21), admin read. Notify TCOM + ExeCom once recipients known (item 13) and emails on |
| Approved climb reviews (L6) | not built; `feedback` is immutable, private | `reviews`: admin publishes a quote from `feedback` (name consent), public read |
| FAQs, glossary, videos, gallery, join steps | static `content.ts`, `glossary.ts` | `faqs`, `glossary`, `media` |
| Page bodies (`subpages.ts`, `pages.ts`), climb-finder rules (mountains moved to Firestore, [ADR 0015](../adr/0015-MOUNTAINS-DATABASE.md)) | static, generated or structured | keep in code (reviewed, versioned, large); revisit with admin editor |
| Survey answers | Google Forms | stay in Forms (₱0, officers own them) |

Backend with no UI yet: `users`, `memberDetails`, `registrations`, `climbPrivate`, `climbInternal`, `climbExpenses`, `notifications`, `releaseNotes`, `feedback`, `pageViews`, `failedRequests`, `auditLog` → phases 3–6 (parity todos in `tests/parity`).

Missing functions: sync old → new (phase 2, item 7) . Missing services: Firebase web app + App Check (item 21) · Brevo (item 8) · MMS receiving account (item 23). No payment gateway ([ADR 0007](../adr/0007-PAYMENTS-MANUAL.md)).

## Plan review (2026-11-09)

Full pass over architecture, API, data and Open Climbs feature parity. New open items 26–34; parity todos added to `tests/parity/open-climbs.test.ts`.

### Architecture

| Area | Finding | Action |
|---|---|---|
| Routing | app URLs undecided; `/open-climbs` already redirects to an info page | item 26 |
| Environments | one Firebase project; preview + local would hit prod | item 27 |
| Backups / DR | no Firestore backup; hard stop runbook exists | item 28 |
| Bundle | Firebase SDK exceeds the 120 KB budget unless lazy-loaded | item 29 |
| Security headers | no CSP yet | item 30 |
| Roles | climb-officer scoping promised, not in rules | item 31 |
| Backend delivery | rules + functions deployed by hand; no CD | keep manual until item 5; then CD job with keyless Workload Identity (₱0) |
| Monitoring | errors only in Cloud Logging; no alert | R8 uptime + free log-based email alert on function errors |
| Regions | Firestore + Functions `asia-southeast1`, Storage `us-east1` | accepted (cost); see risks |
| Static fallback | R5c needs a build-time snapshot of public collections | design with item 21 |

### API

| Area | Finding | Action |
|---|---|---|
| Contracts | callables have no documented inputs/outputs/errors | document per callable in API.md as each UI lands |
| Abuse | callables + public `inquiries` lack App Check | App Check monitoring since item 21; `enforceAppCheck` on callables as their UI lands (R7) |
| Email | Brevo free tier is daily-capped; reminders + announcements batch through `batchSend` | check volume vs cap before emails on (item 8) |
| External | Open-Meteo (weather, free, no key), AllTrails/Komoot/Google Maps embeds, PAGASA/Windy links used by old event page | allow in CSP (item 30); no keys needed |
| Release notes | checkpoint per repo (`sourceRepo`, contract in [API](../guides/API.md)); commit-type noise | item 25 |

### Data

| Area | Finding | Action |
|---|---|---|
| Free tier | only the first database gets free quota | item 33 |
| Shapes | functions are JS, frontend TS; list items in `siteSettings` can't be checked by rules | shared types + runtime validation in the services layer (item 21) |
| Search | `searchIndex` is static; Firestore content (climbs, announcements) won't be searchable | merge Firestore results at runtime, or index at build, with item 21 |
| Retention | lifecycle file 730 d vs policy 90 d; no retention for inquiries/logs | items 20, 32 |
| Seed | sample `content.ts` is not official: seed only officer-confirmed content (item 11); sample stays as fallback | items 11, 22 |

### Open Climbs features not yet tracked

Compared the old app's routes and pages with the parity todos; these were missing and are now `it.todo`: weather forecast per climb (Open-Meteo) + PAGASA/Windy links · trail map embeds (AllTrails/Komoot/Maps) · packing list + LNT ethics · registrant-only section (participants, resources, pre-climb meetings, officer contacts) behind sign-in · admin audit log · help + privacy pages · installable app (PWA manifest, icons) · accessibility tests (old app has `tests/accessibility`) · verify-email banner · edit registration · receipt viewer · beginner guide + registration/cancellation policy · admin climb setup checklist · in-browser image compression (keeps Storage small) · member + admin help guides (old `USER_MANUAL.md`) · lightweight markdown for notes. Admin scripts: item 34. Swept: all old routes, pages, components, utils, hooks, contexts, data and scripts.

## Payments

Goal: every fee collected **before the climb**, no officer advancing money. No gateway, ₱0 per payment: [ADR 0007](../adr/0007-PAYMENTS-MANUAL.md) (supersedes PayMongo, ADR 0002).

```mermaid
sequenceDiagram
  actor P as Participant
  participant S as Site
  participant B as Firebase
  participant W as GCash / bank app
  actor O as Officer
  P->>S: Register (pending, slot held)
  S->>B: registration + fee breakdown (paymentMath)
  S-->>P: MMS QR (gcash-qr/)
  P->>W: scan + pay (now, later, or instalments)
  P->>S: upload receipt
  S->>B: payment-proofs/{climb}/{user}
  O->>B: match reference no. → verified
  B-->>P: status update (email after switch)
  Note over B: unpaid → reminder (sendReminderNotifications) · after cut-off → slot released
```

- Climb page shows full fee breakdown + convenience fee before payment. Guide/porter fees paid after climb from collected funds.
- Refunds (officers to approve): MMS cancels → full refund/credit · participant cancels ≥ 7 days before → minus costs paid · no-show → none.
- Receiving account: MMS-owned GCash / bank (item 23). Officers match receipt reference numbers against the account statement.

Costs: [BILLING](../guides/BILLING.md#payments).

## Media

Why: [ADR 0004](../adr/0004-MEDIA.md).

| Media | Where | Shown as |
|-------|-------|----------|
| Site photos | `public/images/`, WebP, ≤ 1.2 MB each, ≤ 15 MB total (`check:images`) | `<img>` |
| Videos | YouTube / MMS Facebook | embed |
| Climb albums | **MMS-owned** Drive folder, subfolder per climb | link only (`href` in `subpages.ts` `/media/photos`, `photoAlbumsUrl` in `content.ts`) |

Never embed Drive files as `<img>`/`<video>` (not a CDN). Link **folders**, not files (enforced by `tests/unit/data.test.ts`).

Add album: upload to `Albums/YYYY-MM climb` → remove opted-out people → share "anyone with link, Viewer" → card `href` + `linkLabel 'View album'` → check → deploy.

Risks: owner leaves → MMS-owned folder, ≥ 2 managers · inactive 2 yrs → sign in yearly · 15 GB full → resize ≤ 2048 px · privacy → photo-consent clause + takedown window (**needs officer approval**) · link rot → yearly link check · repo bloat → image budget.

## Hosting & billing

Costs, accounts, Firebase hard stop, per-payment fees: [BILLING](../guides/BILLING.md).

## Quality harness

Gates, tests, hooks, Quality Gates: [CODE-QUALITY](../guides/CODE-QUALITY.md). Why: [ADR 0003](../adr/0003-QUALITY-HARNESS.md). The draft replaces the blocked native duplicate checker with a Node.js gate, retaining the 1.3% limit ([ADR 0022](../adr/0022-NODE-DUPLICATION-GATE.md)).

## Content needed from MMS

**Data loading: owner** (was Ken; reassigned to the owner 2026-11-10, decision 2026-11-09 before): officers current + past ([#193](https://github.com/Oweeboi011/MMS-Official-Site/issues/193)), past open climbs all years ([#194](https://github.com/Oweeboi011/MMS-Official-Site/issues/194)), past members ([#195](https://github.com/Oweeboi011/MMS-Official-Site/issues/195); roster model proposed in [ADR 0009](../adr/0009-PAST-MEMBERS-ROSTER.md), waiting for owner + DPO, RA 10173). Dev builds the tooling (climbs editor/import, members roster). Records must come from MMS; none are invented.

| Item | Page |
|------|------|
| Current officers (**waiting**) · committees | About |
| Official email, social links | Footer, Join |
| Membership requirements, dues, BMC fee | Join, BMCM |
| Upcoming open climbs + fees | Activities |
| MMS photos/videos (replace Wikimedia) | Media, home |
| Member stats · history after 2003 | Members, History |
| Trail-class review (Top 100) · past-officer spellings | Mountains, Leadership |
| **Past officers from way back** (Execom, TComm, BOT): name, role, term per year; entered in `/admin` → Leadership (`current` off) | Leadership |
| Refund policy · privacy notice | Registration |

## Recommendations & enhancements

Ordered by value for cost. All within the cost cap unless marked.

| # | Recommendation | Why | When |
|---|---|---|---|
| R1 | Services layer + auth state first (item 21), behind `VITE_WRITES_ENABLED=false` | every later phase needs it; read-only keeps sync safe | phase 3 |
| R2 | Read climbs from Firestore; keep a static fallback if Firestore fails (list done 2026-11-09: live `climbs`, sample until data exists; failed read shows nothing, retried next page) | one source of truth; site stays up | phase 3 |
| R3 | Firestore `onSnapshot` only on officer screens; public pages use one-time reads + cache | stays in free read quota | phase 3+ |
| R4 | Admin screens for announcements, officers, site settings (item 22) | ends "send it to Owee" bottleneck | phase 6 |
| R5 | `siteStats` refreshed by a scheduled function into one doc | 1 read per visit instead of counting | phase 3 |
| R5b | Receipt check helper: officer view lists unverified proofs with amount + reference no. side by side | manual verification is the main payment cost | phase 6 |
| R5c | Static fallback for public pages (last good `content` snapshot) if Firestore is down or hard stop fires | site stays readable | phase 3 |
| R6 | Apply Storage lifecycle + CORS; retention set by officers (item 20) | privacy (RA 10173), storage cost | before uploads |
| R7 | App Check **enforcement** on callables, Storage, then Firestore (registered + monitoring since 2026-11-09, item 21; Firestore needs public REST reads to send a token first) | blocks scripted abuse that could trip the hard stop | phase 3 |
| R8 | ~~Uptime check~~ (done 2026-11-09: `.github/workflows/uptime.yml`, every 6 h: www + a public Firestore read; failure → GitHub email). Callable ping waits for the first public callable | hard stop or expiry is silent today | done |
| R9 | ~~Dependabot~~ (done 2026-11-09: `.github/dependabot.yml`, monthly grouped PRs into `development` for both `package.json`s + Actions) | ports pin exact versions; audit only catches high+ | done |
| R10 | Refactor the complex ported functions when touched (item 18) | warn-only override hides real complexity | ongoing |
| R11 | Climb log / passport from real registrations | member value (Features P2–3) | after switch |
| R12 | [#96](https://github.com/Oweeboi011/MMS-Official-Site/issues/96) Print or save the climb-day sheet before leaving coverage. Locally includes the planned itinerary, officers, pickup points and water notes with the confidential roster. No offline app storage. | trailheads have no signal | after switch |
| R13 | Tagalog copy for key pages | reach | officers decide |

Not recommended: payment gateway for now (fees + KYC; revisit per ADR 0007) · SMS / Viber notifications (paid, cost cap) · native app (out of scope) · a CMS service (paid or another account to own).

## Risks & challenges

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| Single maintainer (Owee): accounts, deploys, secrets | site stalls if unavailable | high | 2-owner rule on every account; docs + runbooks here; MMS Gmail owner on Firebase (item 1) |
| Billing on Owee's account (item 1) | personal liability on a personal card | high until moved | move to MMS billing account; budget + hard stop wired |
| Hard stop fires (abuse, bug, loop) | all Firebase features down until relinked | low | App Check (R7), max 5 instances, uptime check (R8); relink steps in [API](../guides/API.md) |
| Password-hash migration fails | users can't sign in, must reset | medium | test with one account in phase 2; fallback = password reset email |
| Two systems during sync (old + new) | double emails, writes lost on new site | medium | emails + writes off until switch; one-way sync; switch checklist |
| Storage in `us-east1`, Firestore in `asia-southeast1` | slower uploads/downloads for PH users; cross-region egress | certain, small | files are small; free tier; region fixed once created |
| Retention mismatch (730 d file vs 90 d policy) | holds medical data longer than promised | high until fixed | item 20 before uploads open |
| Free tiers change (Firebase, Cloudflare, Brevo) | surprise cost | low | budget alerts + hard stop; BILLING re-checked yearly |
| reCAPTCHA Enterprise past 10k checks/month (bot floods sign-in) | US$8 tier > US$1.70 hard stop → Firebase down | low | only `/account/*` + `/admin` load it; token TTL 1 day; check Fraud Defense usage monthly; switch App Check to classic reCAPTCHA v3 (free 1M) if usage climbs |
| Company laptops block Firebase / Cloudflare consoles (item 6) | can't operate from work | medium | CLI works; personal device fallback |
| Network TLS interception breaks `gcloud` | can't apply bucket settings | certain on company network | console or another network (item 20) |
| CD skips the deploy if a Cloudflare secret is missing or empty (it still reports success) | merged code not live, silently | low | check the run log after a merge; token set 2026-11-10; `npm run deploy:prod` as fallback |
| Content never confirmed by officers (items 11, 13–17) | sample data public (banner off since 2026-12-09) | medium | content list with owners; banner says "sample" |
| Domain expiry 2027-01-05, auto-renew off (item 4) | site goes dark | medium | accept Namecheap push, auto-renew on |
| Secrets typed into shells/chat | leak | medium (happened once, prefix only) | prompt-only secret entry; fine-grained, expiring tokens; rotate on doubt |
| Manual payment verification (no gateway) | slow confirmations; officer workload; fake receipts | medium | reference-no. check vs statement; R5b helper; refund policy approved first; revisit gateway if volume grows |
| Personal wallet used to receive payments | MMS money mixed with an officer's | medium until item 23 | MMS-owned account only |
| All site data in Firestore (item 22) | public pages depend on Firebase + hard stop | medium | static fallback (R5c); reads cached; free quota far above traffic |
| Privacy (RA 10173): medical certs, IDs | legal + trust | medium | private bucket, rules tests, retention, DPO, consent at registration |
