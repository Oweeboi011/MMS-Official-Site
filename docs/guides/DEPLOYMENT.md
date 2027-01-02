# Deployment

> - **Purpose:** How changes reach the live site, and how the services are set up.
> - **For:** Developers · Owner (accounts, billing)
> - **In short:** Every change goes to a preview site first, then to www.metropolitanms.org after the owner approves. Also covers the domain, accounts and Firebase setup.

**Production: https://www.metropolitanms.org/** on Cloudflare Pages (free), project `mms-official-site` in the MMS Cloudflare account. Live since 2026-11-05. Why: [ADR 0001](../adr/0001-HOSTING.md).

## Deploy (Wrangler CLI)

```sh
npx wrangler login        # once; wrangler is a pinned devDependency
npm run deploy:preview    # check → build → perf → https://preview.mms-official-site-1qd.pages.dev
npm run deploy:prod       # check → build → perf → production → prod parity → smoke
```

- No Cloudflare Git integration: deploys run from `scripts/deploy.mjs`, locally or via GitHub Actions ([branches](#branches--environments)).
- Pages URL: `https://mms-official-site-1qd.pages.dev` (`-1qd` suffix: the plain name was taken).
- No top-level `404.html` → Pages serves `index.html` for deep links (SPA). `public/{assets,images}/404.html` make missing files there a real 404, not cached HTML.
- Headers (`public/_headers`): CSP, HSTS (1 year, no subdomains), cache rules. The post-deploy smoke run asserts HSTS and cache headers on the live site.
- Search: `public/robots.txt` (blocks `/account`, `/admin`); `sitemap.xml` is generated at build from the route data (`tools/sitemap-plugin.ts`, public pages only). Each page sets a canonical link; any host but `www.metropolitanms.org` gets `noindex`.
- Headers/cache: `public/_headers` (security headers, CSP enforced, `/assets` 1 yr immutable, `/images` 1 week).
- Guards (`scripts/deploy.mjs`): check → build → bundle budget → deploy → prod parity → smoke (`main`). Smoke = the signed-out `tests/e2e/smoke.spec.ts` run against the live site (`npm run test:smoke`, `SMOKE_URL` to aim elsewhere); a failure fails the release run. Parity waits up to 5 min for the edge to serve the new page and every JS/CSS chunk, so smoke never starts on a half-updated site.
- CI/CD per branch: [below](#branches--environments).
- New account only: create the project once with `npx wrangler pages project create mms-official-site --production-branch main --force`. `--force` keeps it on classic Pages; without it wrangler delegates to Workers, rewrites `vite.config.ts`/`package.json`, adds `wrangler.jsonc`, and (4.151–4.157) crashes. Never pass `--force` again after. New `*.pages.dev` hostnames take a few minutes to get TLS.

## Branches & environments

```mermaid
flowchart LR
  F[feature/*] -->|PR + Quality Gates + review| DEV[development]
  DEV -->|auto deploy| PV[preview<br/>preview.mms-official-site-1qd.pages.dev]
  DEV -->|release PR + Quality Gates| M[main]
  M -->|deploy, needs approval| PR[production<br/>www.metropolitanms.org]
```

| Branch | Gets | Quality Gates | CD |
|--------|------|----|----|
| `feature/*`, `fix/*` | daily work | on PR | — |
| `development` | integrated, tested work | PR + push | auto → preview |
| `main` | released code only (PR from `development`) | PR + push | → production after `production` environment approval, then prod parity |

Every PR targets `development`. A PR into another feature branch merged after that branch landed never ships (#648, #649 lost 2026-12-09); don't push to a branch once its PR is merged.

After a successful push-triggered preview deployment, CD opens a draft release PR from `development` to `main` if none is open. An existing release PR updates automatically as `development` advances. If preview deployment is skipped (for example, a missing Cloudflare token), no release PR is opened. Human review, required checks, and production approval remain mandatory.

Data per environment:

| Where | Firebase | Writes |
|---|---|---|
| local dev, CI tests | emulators (`VITE_USE_EMULATORS=true`), or none | test data only |
| preview | prod project | **off**: `deploy.mjs` builds with `VITE_WRITES_ENABLED=false`; `/admin` shows read-only, saves refused |
| production | prod project | on (admins) |

Climb registration (`VITE_REGISTRATION_ENABLED=true`) is on for preview and production builds since 2026-12-09 ([ADR 0016](../adr/0016-REGISTRATION-ON-THIS-SITE.md)); the local dev server (`npm run dev`) has it on too unless set to `false`, and test builds leave it off. Local registrations are real unless `VITE_USE_EMULATORS=true`.

Never test data in prod. Rules still guard writes; the flag stops honest mistakes on preview.

AI in the loop (₱0): Claude Code `/code-review` + done gate before every commit (`.claude/CLAUDE.md`); PR template repeats the gate. No paid AI review in Quality Gates (cost cap).

GitHub setup (repo settings, owner): protect `development` + `main` (PR required; `Code Quality & Security`, `End-to-End Tests`, `Security Rules Tests` required; no force push); environment `production` with required reviewer; secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. Both secrets are set (2026-11-10; the token is Account → Cloudflare Pages → Edit, MMS account only), so CD deploys preview on every push to `development` and production on `main`. **Allow GitHub Actions to create and approve pull requests** is enabled for release-PR creation; only that job gets `pull-requests: write`, and it only opens drafts. If a secret is missing or empty, CD still passes but skips the deploy (Release Guard warning): check the run log, then deploy locally with `npm run deploy:prod`.

**GitHub Releases:** every merge to `main` creates the next release automatically (CD job `release`: v1.1.0, v1.2.0, …, notes = merged PRs grouped by label via `.github/release.yml`), whether the Cloudflare step deployed or was skipped. v1.0.0 was the manual first release.

## Backend (Firebase)

Project `mms-official-site-513809`. Run from `src/backend` (`firebase.json` there). Not in CD: deploy by hand after the PR merges.

```sh
cd src/backend
npx firebase-tools@15 deploy --only firestore,storage   # rules + indexes (src/backend/firebase)
npx firebase-tools@15 deploy --only functions           # all functions (after firestore: new queries need their indexes built first)
npx firebase-tools@15 deploy --only functions:<name>    # one function
```

### Release checklist

The calendar roster migration below overrides the usual order for a release containing it.

1. Release PR `development` → `main`: notes, risk, rollback target (previous tag). A human approves and merges.
2. CD deploys the app. It does not deploy Firebase: run the backend deploy above, **rules first, then functions**, when either changed.
3. One-time scripts the release needs (for example `tools/admin/backfill-group-members.mjs`), then `node tools/admin/check-rules-drift.mjs` (read-only: production rules must match the repo), then smoke checks as an officer (the automatic smoke only covers signed-out pages).
4. Rollback: redeploy the previous tag's app; redeploy that tag's `firestore.rules` if rules changed.

### Calendar roster ownership

Before merging a release containing roster ownership, stop calendar, climb, RSVP and attendance writes, including Admin SDK jobs, and back up the named Firestore database. From the repository root, run `node tools/admin/claim-event-rosters.mjs --project <project-id>` (dry run). Resolve every reported collision manually; never guess which event owns attendance. The dry run counts account-linked attendance with mismatched IDs without printing identities; the migration blocks until an authorized operator verifies and reconciles each record. Verify each listed climb against its historical roster; empty legacy owner claims alone do not prove ownership. With writes still stopped, run the same command with `--apply --confirm-writes-paused --confirm-climb-owners` after verification, then rerun the dry run to check it. The script keeps existing event IDs and attendance, stores stable IDs on climbs, reserves planned and orphan IDs, retires removed sample claims without deleting their answers, and stops if a source changes during migration. An undated climb receives an opaque ID beginning `0000-00-00`; this is not its event date and its historical roster still requires review.

Deploy the new rules and app while writes remain stopped; verify a new and a rescheduled climb, an existing event's attendance, a planned event, and deletion before reopening writes. Repeat the dry run and apply with writes paused whenever the built-in planned calendar changes, so removed samples are retired. Old clients cannot create or edit climbs under the new rules and do not understand stable IDs; require them to refresh. If rolling back, keep event access and writes stopped until attendance and RSVP IDs are reconciled and verified. Do not remove ownership records or overwrite post-migration data with the backup.

### Training fee migration (done 2027-01-01)

Applied in production 2027-01-01; rerun the dry run if a public fee ever reappears. The migration moves `climbs.fees` and calendar `data.fees` to separate Training fee documents without rewriting registrations, attendance or expenses. App readers, rules, Finance and reminders use the private schedules. TCom still has to mark the BMC Proper session.

TCom must verify the intake type for each Training record and the actual BMC Proper session for each later intake. The rules accept `trainingIntake: { course: "bmcm" }` for a verified BMCM intake or `trainingIntake: { course: "later", bmcProperEntryId: "<verified entry ID>" }` for a later intake. Admins set it in **Edit climb → Training (BMCM) → Who can register**. No mapping means no new enrolments, online or added by an officer. A later intake needs the published, explicitly marked BMCM session, its active owned roster and attended rows linked to each applicant's account; titles and roster names are not evidence. Leave unresolved records for TCom. Existing registration and payment snapshots are kept.

Rehearse on synthetic data:

```sh
npx -y firebase-tools@15.35.0 emulators:exec --config src/backend/firebase.json --only firestore --project demo-training-fees "node tests/integration/training-fee-migration.emulator.mjs"
```

The rehearsal checks the dry run, readiness guards, exact values, conflicts, and no-op reruns. Applying later requires `--confirm-writes-paused`, `--confirm-backup-verified` and `--confirm-private-readers-ready`. If a source changes, stop and rerun the inventory. A rollback must never put Training fees back on public documents.

In the owner-led cutover, pause Training plan, calendar, registration and attendance writers (including old clients and privileged import jobs) and pin known-good app, rules and Functions revisions. Verify the backup, roster and registration claims and approved intake mappings. Deploy compatible private readers and rules while writes are stopped, then migrate, rerun the dry run and confirm no public fee copies remain in Firestore or generated assets. Test both eligible and denied reads, managed and self-enrolment, recorded payment history, Finance totals and the same counts and links before reopening writes. Require refreshed clients. If a check fails, keep writers paused and fix forward or restore only to private storage with matching readers and rules; never enable the old public fee writers.

### Registration uniqueness

Before deploying the registration-claim rules, stop all registration creates, account linking, status changes, deletions and Admin SDK writers, then back up the named Firestore database. Run `node tools/admin/claim-registrations.mjs --project <project-id>` as a dry run. It reserves one registration per account and climb, including cancelled registrations, matching the existing registration screen. Resolve every duplicate, mismatched claim and legacy roster entry without a matching pending or confirmed registration manually; preserve payment and attendance history and never infer an account identity. Apply with `--apply --confirm-writes-paused`, then rerun the dry run until it reports zero pending claims. An interrupted apply is rerunnable with writes still paused.

The inventory reads all registrations, public climbs, internal climb rosters and the `climbs` collection group once, plus two transaction reads per missing claim; estimate the read cost against the billing cap before running it. Private climb access and feedback require a claim referencing the viewer's pending or confirmed registration; stale legacy rosters no longer grant access. Deploy the new frontend, functions and rules together while writers remain paused, require old clients to refresh, and verify self-registration, duplicate rejection, walk-in linking and immediate access revocation after cancellation. If rolling back, keep registration writes paused until claims and registrations are reconciled; old clients cannot maintain the uniqueness invariant.

The registration-created function retains unexpected duplicates and reports them in failed requests for review; it does not resolve them automatically. Review both records and preserve payments and attendance before correcting a conflict.

Client rules reject moving an existing registration to another climb, even for admins: the current triggers cannot safely transfer its counts and history. Cross-climb corrections require a separately reviewed administrative procedure.

### Recovering an account operation

If a profile correction reports an uncertain result, leave its journal in place and stop new profile corrections and all other Auth writes for that account. An authorized operator must verify that every earlier correction invocation has finished (including retries and in-flight instances) before recovery; elapsed time alone is not proof. If that cannot be established, do not recover. With access restricted and writes still paused, run `node tools/admin/recover-profile-correction.mjs <uid> --project <project-id>` for a dry run, then use `--apply --confirm-worker-drained --confirm-auth-writes-paused` only after verifying both conditions.

Recovery completes a correction only if Auth matches the intended values, or discards its journal if Auth remains unchanged. If an interrupted deletion has already removed Auth, recovery finishes the remaining personal-data purge; failures leave the journal for another attempt. If Auth still exists, independently verify it is the original account before adding `--confirm-original-account` to allow a fresh deletion request; the creation timestamp alone does not establish identity. If the account differs, or the journal is malformed, it stops for manual investigation; do not overwrite Auth or delete the journal blindly. A completed operation creates a privacy-minimized audit entry identifying the original admin; use the operator's cloud access audit trail for recovery attribution. Verify Auth, Firestore, and the audit record before resuming writes. A rollback must preserve and reconcile any journal; restoring old functions alone cannot undo a partially applied Auth update.

Correction and deletion callables share the lock. Other Admin SDK tools and triggers bypass client rules and do not yet all share it; audit those writers and coordinate them before releasing this change.

`move-account-data.mjs` and `copy-old-data.mjs` are read-only. Their legacy writes did not maintain registration claims, enforce current Training eligibility, or coordinate with account recovery and held email deliveries. For a verified relink, use the supported registration/account editors where applicable. Escalate any unresolved history or identity conflict for an owner-reviewed reconciliation; neither an email match nor an old script can safely move that data.

The legacy account-swap tool is not an identity matcher: email alone does not establish identity. Independently verify every proposed pair, confirm a restorable Auth and Firestore backup, and pause all account writers before applying it with `--confirm-writes-paused --confirm-identities-verified --confirm-backup-verified`. It stops on a pending account operation or failed import. If an import fails after deletion, keep writes paused and restore the affected Auth account and documents from the verified backup; rerunning the matching scan alone cannot restore the removed account.

**Optional: deploy the backend from GitHub.** Workflow `Backend Deploy` (manual only, from `main`, needs a reviewer to approve the `production` environment) runs the two commands above in order, then the drift check. It does nothing until the repo secret `FIREBASE_DEPLOY_KEY` exists, which is a **write-capable** service-account key for the project: only add it if you accept that risk, scope the account to what `firebase deploy` needs, and prefer keeping deploys by hand if unsure. Never run in GitHub yet.

**Weekly drift check (on since 2026-11-24):** workflow `Rules Drift` runs `check-rules-drift.mjs` every Monday and fails if production rules differ from the repo. It uses repo secret `GCP_RULES_READER_KEY`, the key of service account `rules-drift-reader` (only **Firebase Rules Viewer**; never in chat or the repo). First run passed; a 403 right after granting the role is IAM propagation, retry. Rotate: make a new key, `gh secret set`, delete the old key. Key made 2026-11-24, **rotate by 2027-11-24**: make a new key, `gh secret set GCP_RULES_READER_KEY`, run the workflow once, then delete the old key ([#464](https://github.com/Oweeboi011/MMS-Official-Site/issues/464)).

Rules tests locally need Java (`winget install Microsoft.OpenJDK.21`), then `npm run test:rules`; without it, Quality Gates runs **Security Rules Tests**.

| Resource | Setting |
|----------|---------|
| Firestore | named DB `openclimbs`, `asia-southeast1` |
| Storage | default bucket, `us-east1` (only no-cost locations are US; fixed once created) |
| Auth | email/password + Google (public name "Metropolitan Mountaineering Society", support email Owee's Gmail until MMS Gmail is a project member); authorized domains `www.metropolitanms.org`, `preview.mms-official-site-1qd.pages.dev` |
| Functions | `asia-southeast1`, max 5 instances, 256 MiB (`shared/admin.js`) |
| Secrets | `BREVO_API_KEY`, `BREVO_FROM_EMAIL` (placeholders until Brevo, open item 8), `GITHUB_TOKEN` (fine-grained, Contents read-only on this repo) |

### Firebase web key + App Check

- **Repo Variables** (not secrets; public web config) feed CD builds: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`, `VITE_APP_CHECK_SITE_KEY`. Missing → site shows sample content, sign-in "not set up".
- **Web API key** ("Browser key (auto created by Firebase)", Google Cloud → Credentials): Firebase's API list + website referrers `https://www.metropolitanms.org/*`, `https://metropolitanms.org/*`, `https://mms-official-site-1qd.pages.dev/*`, `https://*.mms-official-site-1qd.pages.dev/*`, `https://mms-official-site-513809.firebaseapp.com/*`, `http://localhost:5173/*`, `http://localhost:4173/*`. Auth enforces it; Firestore ignores key restrictions (rules guard data).
- **App Check**: reCAPTCHA Enterprise key "MMS site App Check (web)" (Google Cloud → Fraud Defense; domains `metropolitanms.org`, `mms-official-site-1qd.pages.dev`, `localhost`, subdomains included), registered for the web app, token TTL 1 day, **monitor mode** (APIs not enforced). Client: `services/firebase.ts` (sign-in/admin only).
- **New host** (custom domain, new Pages project): add it to Auth authorized domains, the key's referrers, and the reCAPTCHA key's domains, or sign-in breaks there.

Set a secret in **your own terminal** (it prompts; never paste the value into a command or chat): `npx firebase-tools@15 functions:secrets:set NAME --project mms-official-site-513809`, then redeploy the functions that use it.

## Accounts

- Cloudflare owner: **MMS shared Gmail** (officers know the address). 2-step verification on Gmail + Cloudflare; recovery known to ≥2 officers.
- **2 owners:** MMS account + Owee Penaranda as **Super Administrator** (Manage Account → Members, own login). Other officers: Administrator. Never share the password.
- MMS Gmail is held by another officer: every MMS-owned account also has Owee as a second owner/admin (Cloudflare Super Administrator, Firebase IAM Owner).
- **Rule for new accounts:** MMS Gmail = primary owner (creates it, holds billing), Owee = second owner. Firebase `mms-official-site-513809` is the exception (created by Owee, 2026-11): move its Blaze billing to an MMS billing account once the Gmail owner is available.
- Wrangler logged in as a member sees several accounts → set `CLOUDFLARE_ACCOUNT_ID` to the MMS account ID before deploying.
- Open check ([ADR 0001](../adr/0001-HOSTING.md)): `dash.cloudflare.com` not blocked on company laptops.

## Domain `metropolitanms.org`

- **MMS owns the domain.** Registered 2023-01-05 at Namecheap; renewed 2027-01-02, expires **2028-01-05** (registry checked 2027-01-02). Auto-renew was **off** before the renewal: check it is on. 2026-11-05: Namecheap "Change Ownership" push from the personal account to the MMS Namecheap account; MMS must accept it, then turn auto-renew on (renewal US$18.98/yr). Registrant contacts → MMS: **after** the Cloudflare transfer below if that's planned (a registrant change locks transfers 60 days), otherwise any time.
- DNS: zone in the MMS Cloudflare account (Free), nameservers `magnolia` / `syeef`.ns.cloudflare.com. Root + `www` = proxied CNAME → `mms-official-site-1qd.pages.dev`; both attached as Pages custom domains. No MX: no email on the domain.
- Canonical host: `www`.

Later (optional, renewal US$11.20/yr): registrar transfer Namecheap → Cloudflare (MMS), in this order:

1. Namecheap → Domain → Sharing & Transfer → Domain Lock **off** → get the EPP/auth code (emailed to the registrant). **Don't edit registrant contacts first.**
2. Cloudflare (MMS) → Domains → Transfers → `metropolitanms.org` → auth code → pay (adds 1 year) → registrant contact = MMS.
3. Approve Namecheap's transfer email (or it completes in ~5 days).
4. Cloudflare: auto-renew **on**. Close the Namecheap listing.

## Budget

Costs, hard cap, Firebase hard stop: [BILLING](BILLING.md).
