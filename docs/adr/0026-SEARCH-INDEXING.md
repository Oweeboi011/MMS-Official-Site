# ADR 0026 — What search engines may index

> - **Purpose:** A recorded decision: what was chosen and why. Changing it needs a new decision record.
> - **For:** Officers and leads · Developers
> - **In short:** Search engines see the public pages of www.metropolitanms.org only. Account and admin pages, and every test copy of the site, stay out.

- **Status:** Proposed
- **Date:** 2027-01-01
- **Deciders:** Owee (to accept)

## Context

The site is one app served with status 200 on every path, on several hosts (production, preview, `pages.dev`, apex). Sitemap, canonical and `noindex` were added one at a time; this writes the rule down.

## Decision

- **Indexed:** public pages on `www.metropolitanms.org`. Each has its own title, description and canonical link (`useDocumentMeta`); `tools/sitemap-plugin.ts` lists them.
- **Not indexed:** `/account/*`, `/admin/*` and `/climbs/:id/register` (`robots.txt`; they show a sign-in prompt to visitors), unknown paths (`NotFoundPage` adds `noindex`).
- **Other hosts:** anything but `www` gets `noindex` at start (`lib/siteUrl.ts`).
- `noindex` hides a page from results; it protects nothing. Private data is guarded by the Firestore and Storage rules.

## Consequences

- A new public page needs `PageHero` or `useDocumentMeta`, and a sitemap entry.
- A new signed-in area goes under `/account` or `/admin`, or gets its own `robots.txt` line.
- Lighthouse marks the preview down for `noindex`; that is expected.

## Alternatives

- Block previews in `robots.txt`: one file serves every host, so it would block production too.
- Real 404 status for unknown paths: needs a server function on every request.

## Related

- [ADR 0008](0008-CLIMB-URLS.md)
