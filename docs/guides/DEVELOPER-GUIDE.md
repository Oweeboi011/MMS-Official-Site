# Developer guide

> - **Purpose:** Day-to-day work on the code.
> - **For:** Developers
> - **In short:** Commands, folder layout, coding rules and the checks and reviews every change goes through.

Setup: [GETTING-STARTED](../GETTING-STARTED.md). Claude Code rules: `.claude/CLAUDE.md` (humans follow the same).

## Commands

| Command | What |
|---------|------|
| `npm run dev` | dev server, http://localhost:5173 |
| `npm run check` | all blocking gates (~15 s); before every push |
| `npm test` | unit, component, integration, parity (vitest) |
| `npm run test:e2e` | Playwright smoke (`npx playwright install chromium` once) |
| `npm run build && npm run test:perf` | build + bundle budget |
| `npm run test:parity` | live site serves local `dist/` |
| `npm run check:audit` | high+ vulnerabilities (site + backend) |
| `npm run test:rules` | Firestore + Storage rules on emulators (needs Java) |
| `npm run test:e2e:signedin` | real sign-in on the Auth + Firestore emulators, Playwright on the dev server (needs Java); Java without admin rights: unzip Microsoft's OpenJDK zip, set `JAVA_HOME` and `PATH` for the shell |
| `npm run deploy:preview` / `deploy:prod` | [DEPLOYMENT](DEPLOYMENT.md) |
| `cd src/backend && npx firebase-tools@15 deploy --only …` | backend ([DEPLOYMENT](DEPLOYMENT.md#backend-firebase)) |

## Workflow

```mermaid
flowchart LR
  B[feature/* from development] --> C[code + test] --> K[npm run check] --> R[code review] --> M[commit -s] --> PR[PR → development] --> P[preview] --> REL[release PR → main] --> D[production]
```

1. Branch `feature/<name>` from `development` ([branches](DEPLOYMENT.md#branches--environments)). Reuse `src/frontend/components` (esp. `ContentBlocks`) before new UI.
2. Test at the lowest level that catches the bug ([CODE-QUALITY](CODE-QUALITY.md#tests)).
3. `npm run check` green; UI change → `test:e2e`.
4. `/code-review` in Claude Code; fix confirmed findings.
5. Update docs + [open items](../solution-plan/SOLUTION-PLAN.md#open-items) in the same change.
6. `git commit -s -m "Short imperative subject"` (hook: sign-off, ≤ 72 chars, no AI co-author).
7. PR → `development` (Quality Gates + template checklist). Release: PR `development` → `main`.

## Editing content

- Subpages: `src/frontend/data/subpages.ts`. Program pages: `pages.ts` + `trainingPages.ts` (list: `programPages.ts`; training ones load on demand). Home: `content.ts`.
- New subpage: add to `sitemap.ts`, then its blocks to `subpages.ts`.
- Photos: add to `data/images.json` → `node tools/fetch-images.mjs`. Albums: Drive links ([media](../solution-plan/SOLUTION-PLAN.md#media)).
- Real data only from MMS. All confirmed → `previewNotice = ''`.
- UI changed → `node tools/screenshots.mjs` (live site; pass a URL for preview/local) to refresh `docs/images/screenshots` used by README + USER-GUIDE.

## Sign-in + admin (local)

1. `cp .env.example .env.local`, fill `VITE_FIREBASE_API_KEY` from `cd src/backend && npx firebase-tools@15 apps:sdkconfig WEB` (keep `# gitleaks:allow` on that line). Optional `VITE_APP_CHECK_SITE_KEY` (public; [DEPLOYMENT](DEPLOYMENT.md#firebase-web-key--app-check), same `# gitleaks:allow`). Only `localhost:5173` / `4173` are allowed referrers for the web key.
2. Safe testing: `VITE_USE_EMULATORS=true` + `cd src/backend && npx firebase-tools@15 emulators:start --only auth,firestore` (Java). Prod: `false`.
3. Emulator data: `SEED_PASSWORD=<pick one> node tools/admin/seed-emulator.mjs` (sample admin + member sign-ins, 2 sample climbs).
4. `npm run dev` → `/account/sign-in`. First sign-in creates `users/{uid}` as `member`.
5. Make an admin (real project, owner, after `gcloud auth application-default login`): `node tools/admin/set-admin.mjs <uid|email>` (rules block self-promotion). Then `/admin`. Never commit uids.

Owner-only scripts (`tools/admin`, firebase-admin from `src/backend/functions`; project from `.env.local` or `--project <id>`):

| Script | Does |
|---|---|
| `set-admin.mjs <uid\|email>` | first admin / break-glass; existing profile: role only |
| `grant-email-members.mjs <uid\|email> [--revoke]` | `canEmailMembers` (rules refuse it from every client) |
| `check-rules-drift.mjs` | read-only: exits 1 when the released Firestore rules differ from `src/backend/firebase/firestore.rules`; run around a release |
| `backfill-group-members.mjs` | once after the task tracker ships: fills `groupMembers` (the task owner list) for people who already hold a group; safe to rerun |
| `purge-admin-pageviews.mjs` | one-off: drop page views logged on `/admin` + `/account` before the client skipped them |
| `copy-old-data.mjs [--apply] [--overwrite] [--only a,b] [--hash-params file]` | everything from the old project: sign-in accounts (Google link kept; passwords only with `--hash-params`) + all 11 other collections, same ids. Dry run by default. Set `GOOGLE_CLOUD_QUOTA_PROJECT=<this project>` for Auth calls. Re-copy climbs with `copy-old-climbs.mjs --overwrite` afterwards: registration triggers bump the counts |
| `swap-account.mjs [--apply]` | destructive old-account swap; dry run by default. Email is not identity proof. Verify every pair and backup and pause writers before applying; see [Deployment](DEPLOYMENT.md#recovering-an-account-operation). |
| `claim-registrations.mjs [--apply]` | reserves one registration per account and climb; dry run by default. Resolve collisions and pause writers before applying; see [Deployment](DEPLOYMENT.md#registration-uniqueness). |
| `recover-profile-correction.mjs <uid> [--apply]` | guarded recovery for interrupted account corrections and deletions; see [Deployment](DEPLOYMENT.md#recovering-an-account-operation). |
| `copy-old-storage.mjs [--apply] [--rewrite]` | copies the old project's Storage files (receipts, certificates, permits, QR images) into this bucket, same paths and tokens; `--rewrite` repoints the links stored in records. Dry run by default |
| `seed-emulator.mjs` | emulator only |
| `import-bmcm-season.mjs <sheet.csv> --by <email> [--season data/bmcm-season-2026.json] [--apply --confirm-writes-paused]` | BMCM season and attendance import; sheet CSV stays outside the repo. Dry run by default; see the safeguards below. |
| `copy-old-climbs.mjs [--from mms-open-climbs] [--apply] [--overwrite]` | copies the old app's `climbs` here with the same ids; dry run by default, existing climbs kept unless `--overwrite`. Needs your Google login on both projects. Interim until the scheduled sync (plan item 7); registrations are not copied |

Old backfills (`backfill-climb-denorm`, `backfill-member-details`) not ported: synced data already carries those fields; port only if a gap shows up.

For the BMCM import, first complete the roster migration in [DEPLOYMENT](DEPLOYMENT.md), back up the data and pause calendar, climb, RSVP and attendance writes. Review the dry run before adding `--apply --confirm-writes-paused`. Existing events must have verified active roster owners; new calendar entries and attendance changes are committed together, up to 500 writes. Split larger imports. If a match is ambiguous or missing, set `entryId` to the verified calendar entry in the season file. For each genuinely new event, set `createNew: true` and a fixed, unused `entryId`; keep both for reruns. Migrated training climbs retain their existing roster IDs when renamed or rescheduled. The sheet uses LAST NAME, GIVEN NAME and one TRUE/FALSE column per session; account links use one exact name match.

Firebase code lives only in `src/frontend/services/` and loads on `/account/*` + `/admin` only (bundle budget: `initialJs` total vs `largestLazyJs` per on-demand file).

## Design sessions

`/grill-with-docs` (Claude Code, `.claude/skills/`): one-question-at-a-time interview on a plan or design; resolved terms go to the domain glossary `docs/guides/CONTEXT.md`, hard-to-reverse decisions to `docs/adr/`. `/grilling` alone = interview without docs.

## Backend changes

- Functions: `src/backend/functions/src` (ESM). Tests: `tests/unit/functions` (vitest, node env, mocked Firebase). Root `npm run check` covers them.
- Rules: `src/backend/firebase/*.rules` → `npm run test:rules` locally, or let Quality Gates run **Security Rules Tests**.
- New dependency: `npm i --prefix src/backend/functions -E <pkg>`.
- Deploy after merge ([DEPLOYMENT](DEPLOYMENT.md#backend-firebase)). Emails stay off until the switch (`EMAILS_ENABLED`).

## Code style

- Small single-purpose units (SOLID); data apart from UI; no god files.
- Navigation: `PageHero` draws the breadcrumbs (`data/breadcrumbs.ts`; detail pages pass `trail`) and, on tool pages, the workspace tabs (`data/workspace.ts`, lazy chunk). New tool page → add it to `workspaceTabs`.
- Money: `peso()` from `lib/peso.ts`. Tables: `DataTable` with `num` for number columns (right-aligned).
- Comments ≤ 2 lines, why not what. No commented-out code.
- PascalCase types/components, camelCase values (eslint warns).
