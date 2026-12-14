# ADR 0017 — Merch pre-orders on the site

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Owner · Officers and leads · Members and guests · Admins · Developers
> - **In short:** Officers post merch (like a climb shirt). Anyone with a site account orders sizes, pays by GCash and uploads the receipt; officers check it and get a count per size for the supplier.

- **Status:** Proposed
- **Date:** 2026-12-09
- **Deciders:** Owee (2026-12-09: "merch announcements like climb tshirts"; chose pre-orders, anyone signed in, optional climb link)

## Context

MMS sells climb shirts and club items. Orders were collected by hand (chats, forms), with sizes and payments tracked in spreadsheets. The site already takes climb payments as GCash receipts that officers verify (ADR 0007).

## Decision

- `merch/{id}` (admin edits in /admin → Merch): `title`, `description`, `photos`, `price` (whole pesos), `sizes`, `orderDeadline?`, `climbId?`, GCash fields, `ordersOpen`, `published`. Public read once published.
- `merchOrders/{id}`: one order per item: `items` (size × qty), `total`, `status` (pending, cancelled), `paymentStatus` (unpaid, submitted, verified, rejected), `receipt`, `adminNotes`, `payTo` (GCash details copied at order time, so buyers can pay after the item is hidden). Buyer and admins read it. Rules: a signed-in buyer creates it for themselves only while the item is published, open and before the end of its deadline day; sizes must be on sale, quantities 1–20, at most 10 lines, and `total` must equal price × pieces. The buyer may send one receipt from their own receipts folder (again after a rejection) and cancel only before a receipt is in; admins can't change payment on a cancelled order; everything else is admin-only.
- Receipts in Storage `merch-receipts/{merchId}/{uid}/…`, private like climb receipts.
- Pages: `/activities/merch` (list), `/merch/:id` (item + order), `/account/orders` (pay, cancel), `/admin/merch/:id` (verify, size totals, CSV). A climb page lists merch linked to it.
- Total is price × quantity at order time. Officers check the receipt amount by eye, as for climbs.

## Consequences

- No emails until Brevo (item 8): buyers check My orders; officers check the admin page.
- GCash: any account officers enter is fine for now (Owee, 2026-12-09); an MMS-owned one later (item 23).
- One more private collection with personal data (name, mobile): covered by the privacy notice's payment purpose; DPO to confirm (item 32).

## Alternatives

- Announcement with a Google Form link: no payment tracking, sizes counted by hand.
- Size sign-up without payment: officers chase money outside the site.
- Orders inside climb registrations: leaves out people not climbing and club-wide items.

## Related

ADR 0007 (manual payments), ADR 0016 (registration on this site), `src/frontend/data/merch.ts`, `tests/unit/merch.test.ts`, rules tests "Merch".
