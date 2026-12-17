# ADR 0021 — Committee members are admins; contributors run climbs

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Admins · DPO · Developers
> - **In short:** BOT, ExeCom and TCom members are admins, and only they are. A new role, Contributor, lets other trusted members run climbs (edit, registrations, payments, health details) with no other admin access.

- **Status:** Proposed
- **Date:** 2026-12-17
- **Deciders:** Owee (2026-12-17: "all committee must be admin", admins outside committees lose admin, contributors create/edit climbs, manage registrations, verify payments, see health info)

## Context

Admin was a role anyone could hold, set by hand: 10 admins were on no committee and 6 committee members were not admins. Organizers who only run climbs held full admin (accounts, audit log, site content, member health records across the club).

## Decision

- Site roles: `member` (any account), `contributor`, `admin`. Admin needs BOT, ExeCom or TCom in `users.groups`; the rules refuse `role: admin` without one.
- `syncAdminClaim` keeps the role in step: joining a committee sets admin; leaving every committee sets member. It mirrors admin or contributor onto the sign-in claim (storage.rules can't read Firestore) and ends sessions that lose access.
- Contributors: create and edit every climb (not delete), its registrations (health and emergency details included), payments, walk-ins, contacts, expenses, climb files and posters; log those actions. No accounts, audit log, content, finance or members.
- Every climb, not only climbs they are listed on: contributors edit officer lists, so a per-climb limit would not hold.
- One-time `tools/admin/apply-committee-roles.mjs` (backup first) moves today's accounts. `set-admin.mjs` stays as break-glass.

## Consequences

- Fewer people can read accounts and the audit log; more people can read registrants' health details, as climb organizers need them on the trail.
- BOT removing someone from a committee removes their admin within seconds.
- New accounts start as member or contributor (createUser refuses admin).
