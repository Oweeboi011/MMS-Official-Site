# Security

> - **Purpose:** How passwords, accounts and personal data are protected.
> - **For:** Owner (accounts, billing) · Data privacy officer · Officers and leads · Developers
> - **In short:** Keys and passwords never go into the code. Personal data follows the Data Privacy Act (RA 10173). Database rules, not the screens, decide who can see what.

## Reporting a problem

- Public contact: `/.well-known/security.txt` → GitHub private vulnerability reporting (enabled 2026-12-03). No public issues for security bugs.
- `Expires` 2027-12-03: renew the date before then ([open items](../solution-plan/SOLUTION-PLAN.md#open-items)). Swap in the MMS mailbox once confirmed.

## Secrets

- Never in code, docs, chat, or commits. Server keys → Firebase Secret Manager; Quality Gates → GitHub repo secrets.
- gitleaks blocks them: pre-commit (staged), `npm run check` (tree), Quality Gates. Config `.config/gitleaks.toml`.
- Old Firebase project's password hash parameters: private, used once for `importUsers`, never stored in repo.
- Leaked → rotate first, then purge history.

## Code

- Banned (eslint): `eval`, `new Function`, `innerHTML`, `dangerouslySetInnerHTML`. React escapes text by default.
- `npm audit` high+ blocks Quality Gates (site + backend). Moderate: [open items](../solution-plan/SOLUTION-PLAN.md#open-items).
- Headers (`public/_headers`): `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (no camera/mic/location), `Content-Security-Policy` (enforced 2026-11-09 after a clean report-only run on preview; violations go to the error log, admin Insights). Uptime: `uptime.yml` every 6 h. Dependencies: Dependabot monthly.
- Access control in Firestore/Storage rules + functions, never only UI ([roles](ARCHITECTURE.md#roles-planned)). Rules live since 2026-11-08; emulator tests (`npm run test:rules`) required in Quality Gates.
- Internal pages (`/admin/*`, `/content`, `/finance`, `/gear`) show a notice to visitors and guest accounts (no group, not admin); their data is gated by the rules. Officer guide text ships in the JS bundle: how-tos only, never data.
- Public photos: a member ticking **Show my photo on public pages** on My details (consent) publishes a copy of their own photo (`public-photos/{uid}`, public read, function-only write) on Leadership cards an admin linked to their account; unticking or removing the photo takes it off.
- Public climb doc: no meeting links, passcodes or phone numbers in announcements (the editor refuses them); meetings go in registrants-only `climbPrivate`, numbers in `climbContacts` (MMS members + admins). No public source maps.
- App Check: reCAPTCHA Enterprise, monitor mode. Firestore can't be enforced (public pages read it over REST without a token); Storage and functions can, after the console shows nearly all requests verified.
- Chats: only the people in a chat read or post in it (committee chat: that committee's members; group: its member list). Admins too: no admin override ([ADR 0018](../adr/0018-CHATS-MEMBERS-ONLY.md)).
- Trainings (ADR 0020): TCom reads and updates registrations, expenses and meetings of Training records only (`isTrainingManager`); never climbs, never deletes. Trainee files reach TCom only through `openTrainingFile`, which checks the record type and writes an audit entry.
- Finance: BOT, ExeCom and TCom read only `financeSummary` totals plus each climb's team leader (already public); per-person payments stay admin-only.
- Function secrets in Secret Manager; set from your own terminal at the prompt, never as a command argument (lands in shell history) or in chat. `GITHUB_TOKEN`: fine-grained, read-only, one repo, expiring.

## Accounts

- Every account MMS-owned: **MMS Gmail = primary owner**, Owee = second owner/admin. 2-step verification; recovery known to ≥ 2 officers; hand over at turnover.
- Least privilege: officers = Administrator, not owner. Never share passwords.

## Privacy (RA 10173)

- Consent + privacy notice at registration (what, why, who sees, how long).
- Collect minimum. Uploaded documents and receipts are deleted automatically **two years after upload** (owner 2027-01-01; `storage-lifecycle.json`); payment records stay.
- Private files (receipts, medical certificates, waivers, permits, forms): owner + admins in `storage.rules`. Saved as token-free links (`lib/storageUrl.ts`) and opened signed in (`PrivateFileLink`), so a copied link opens for no one else. Older uploads carried download tokens: revoke them once the release is live (security review 2026-12-15).
- DPO assigned; NPC registration checked; breach → notify NPC + people within 72 h.
- Albums: "anyone with link" = public → photo consent + takedown window (needs officer approval).
