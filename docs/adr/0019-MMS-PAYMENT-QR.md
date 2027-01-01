# ADR 0019 — One MMS payment QR for climbs and merch

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers
> - **In short:** Climbs and merch are paid to one MMS QR code. Admins set it once in Site settings → Payment and can upload a new one at any time.

- **Status:** Proposed
- **Date:** 2026-12-15
- **Deciders:** Owee (2026-12-15: "we will be using MMS QR moving forward for payments. i need this QR code to be replaceable too in the future")

## Context

Each climb and merch item had its own GCash name, number and QR ([ADR 0007](0007-PAYMENTS-MANUAL.md), [ADR 0017](0017-MERCH-PRE-ORDERS.md): "any GCash account for now"). In production, 9 of 17 climbs carried their own. Changing the account meant editing every climb.

## Decision

- `siteSettings/site` gets `gcashName`, `gcashNumber`, `gcashQrUrl` (admins; rules: ≤ 120, ≤ 20, `https://` only). Editor: Site settings → **Payment**, QR by upload. Replacing it = upload the new QR and Save.
- Where to pay = the climb's or item's own GCash fields if any are set, else the MMS QR (`data/payTo.ts`). Used by My climbs → Pay, the admin climb payments panel, My orders.
- A merch order copies the account it was placed with (as before), so the buyer still sees it if the item changes. Orders placed before an MMS QR existed and without one fall back to the current MMS QR.
- Per-climb and per-item fields stay as an exception (labelled "blank = MMS QR"); clearing them switches that climb to the MMS QR.

## Consequences

- One place to change the account; old QR images stay in Storage (no delete) for receipts already checked against them.
- Climbs with their own GCash keep showing it until an admin clears those fields, or the climb is over.
- **Finished climbs** (owner 2027-01-01): climb records are public, so the daily job (`scheduled/finishedPayTo.js`) moves the three fields of a completed or cancelled climb to `climbPrivate.payTo`, read by its registrants and managers only. My climbs → Pay and the Money tab read it from there; if it doesn't load they say so instead of showing the MMS QR. Use the MMS QR instead (Money tab) removes it. `snapshot.json` never carries a climb's GCash.
- Closes the "which account" part of open item 23 once the MMS QR is uploaded; who verifies receipts stays open.

## Alternatives

- Remove the per-climb fields: simpler, but no way out for a climb paid elsewhere (e.g. a co-hosted climb).
- MMS QR always wins: silently changes where people pay on climbs already collecting.

## Related

ADR 0007, ADR 0017 (merch), `src/frontend/data/payTo.ts`, `tests/unit/payTo.test.ts`, rules tests "MMS payment QR".
