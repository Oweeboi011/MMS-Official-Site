# Data

> - **Purpose:** What information the site keeps, and where.
> - **For:** Officers and leads · Site admins · Data privacy officer · Developers
> - **In short:** Every kind of data (announcements, officers, climbs, registrations, receipts…), where it is stored, and who can see or edit it.

What data exists and where. Today all site content is static TypeScript; live data moves to Firestore with Open Climbs ([plan](../solution-plan/SOLUTION-PLAN.md#open-climbs-migration)).

## Content (`src/frontend/data`)

| File | Holds | Edit |
|------|-------|------|
| `sitemap.ts` | sections, subpages, `legacyRedirects` (old Google Sites URLs) | by hand; tests check every subpage renders |
| `subpages.ts` | `ContentBlock[]` per subpage | by hand |
| `pages.ts` | program pages (BMC, Open Climbs, Outreach, SART) | by hand |
| `content.ts` | home: officers, FAQs, climbs, announcements, surveys, videos, `previewNotice`, contact | by hand |
| `glossary.ts` | MMS abbreviations (BMCM, AMC, LNT, SART…): tooltips + `/about/glossary` | by hand; officers confirm wording |
| `credits.ts` | photo attributions | **generated** by `tools/fetch-images.mjs` |
| `topMountains.ts` | Top 100 PH peaks | fallback until `mountains` (Firestore) has peaks; its ratings show until a peak has its own ([ADR 0015](../adr/0015-MOUNTAINS-DATABASE.md)) |

`ContentBlock` types: `text · stats · cards · steps · table · timeline · people · quotes · checklist`. New UI → new block type + render in `ContentBlocks.tsx`, not a one-off component.

Sample content is flagged by `previewNotice`. Real officers, fees, dates come from MMS only, never invented ([content needed](../solution-plan/SOLUTION-PLAN.md#content-needed-from-mms)).

## Tool inputs (`data/`)

`images.json`: Wikimedia photos (`slug`, `width`, `file`, `place`). `node tools/fetch-images.mjs` → `public/images/*.webp` + `credits.ts`.

## Firestore + Storage (Open Climbs)

Database `openclimbs` (`asia-southeast1`) and the default Storage bucket (`us-east1`) exist since 2026-11-08 and are **empty** until the first sync (phase 2). Same shapes as the old app: [mms-open-climbs DATA](https://github.com/Oweeboi011/mms-open-climbs/blob/main/docs/guides/DATA.md).

| File | Holds |
|------|-------|
| `src/backend/firebase/firestore.rules` | who reads/writes each collection (tests: `tests/integration/rules.emulator.mjs`) |
| `src/backend/firebase/firestore.indexes.json` | composite indexes |
| `src/backend/firebase/storage.rules` | private files: receipts, medical certs, documents |
| `src/backend/firebase/storage-lifecycle.json`, `cors.json` | delete uploads after 730 days; allowed origins (www + localhost). Applied (deletion 2027-01-01) |

### Site content collections (open item 22)

Public read, admin write; replace the matching `content.ts` exports (kept as fallback). Pages read them since 2026-11-09 ([API](API.md#public-reads-no-sign-in-no-sdk)): an empty collection keeps the sample; a saved `siteSettings/site` wins field by field, blanks included. Required text must be non-blank; site image paths must be flat `/images/<name>.<webp|jpg|jpeg|png|svg>`.

| Collection | Fields | Replaces |
|---|---|---|
| `announcements` | `title` ≤ 200, `summary` ≤ 2000, `category` (Climbs, Training, Outreach, Organization, SART; was Club until 2026-12-14), `publishedAt`, `published` (drafts admin-only), `updatedAt?`, `link?` (site path). New climbs and merch post `climb-{id}` / `merch-{id}` themselves ([ADR 0018](../adr/0018-AUTO-ANNOUNCEMENTS.md)) | `announcements` |
| `merch` | `title` ≤ 120, `description` ≤ 4000, `price` (int ₱), `ordersOpen`, `published` (drafts admin-only), `photos?`, `sizes?` (≤ 20 each), `orderDeadline?`, `climbId?`, `gcashName?`, `gcashNumber?`, `gcashQrUrl?`. Orders in private `merchOrders` (buyer + admins; receipts in `merch-receipts/`) ([ADR 0017](../adr/0017-MERCH-PRE-ORDERS.md)) | — (new) |
| `officers` | `body` (execom, tcomm, bot), `role`, `name` ≤ 120, `order` (int), `current` (false = past, e.g. past presidents), `term?` ≤ 40, `uid?` (linked account, admin picks it), `photo?` (admin upload, or the linked member's public copy written by `syncPublicPhoto` when they tick `memberDetails.publicPhoto`; file `public-photos/{uid}/…`, public read), `updatedAt?` | `officers`, Leadership page (`/about/leadership` blocks in `subpages.ts`) |
| `committees` | `tag`, `title`, `headTitle` (Head, Commander…), `headName` (blank until named), `headUid?` (head's linked account), `description` ≤ 1000, `order` | Committees page (`/about/committees`) |
| `surveys` | `title`, `description`, `audience` (Members, Guests, Everyone), `status` (Open, Closed), `formUrl?` (`https://…`; left out until the form exists), `closes?`, `updatedAt?` | `surveys` |
| `siteSettings/site` (only doc id `site`) | contact, `socials` map (facebook, instagram, youtube, tiktok → `https://` only; `content.ts` and `Footer` use `NavLink[]`: the services layer (item 21, not built) must convert), `previewNotice`, motto, home copy (hero meta, ticker, journey, join steps), heritage stats, `photoAlbumsUrl`, `headings` (≤ 20 rows `{block, eyebrow, title, intro}` overriding home blocks and section pages; blank part = default in `data/headings.ts`), `gcashName?` ≤ 120, `gcashNumber?` ≤ 20, `gcashQrUrl?` (`https://`): the MMS payment QR every climb and merch item uses unless it has its own ([ADR 0019](../adr/0019-MMS-PAYMENT-QR.md)) | `contactName`, `contactPhone`, `membershipEmail`, `socials`, `previewNotice`, `motto`, `heroMeta`, `tickerItems`, `journey`, `joinSteps`, `stats`, `photoAlbumsUrl`, `headings` |
| `inquiries` | `name`, `email`, `interest` (membership, climb, other), `message` 1–2000, `consent: true` (privacy notice), `phone?`, `createdAt` (server time); **guest create, admin-only read**; spam guard = App Check (item 21) | Google Form (L2) |
| `reviews` | `climbTitle`, `name`, `rating` 1–5, `quote` ≤ 1000, `published`, `publishedAt`, `climbId?`, `feedbackId?`; drafts admin-only | new (L6), quoted from `feedback` with consent |
| `faqs` | `q` ≤ 300, `a` ≤ 2000, `order` | `faqs` |
| `glossary` | `term` ≤ 20, `name`, `about` ≤ 1000 | `glossary.ts` |
| `media` | `kind` (video, photo, album), `title`, `url` (`https://` or `/images/`), `order`, `place?`, `poster?`, `credit?` | `videos`, `gallery`, album links |
| `eventExpenses/{entryId}` | `items[]` (`label`, `amount`, `budget?`, `note?`) ≤ 200, `updatedAt`: actual costs of a calendar event that isn't a climb; BOT, ExeCom, TCom and admins only; kept when the event is deleted | `ExpensesCard` on `/events/:id` |
| `merchCosts/{merchId}` | `items[]` (`label`, `amount`), `updatedAt`: supplier and other costs per merch item; admins only | `/admin/merch/:id` |
| `financeSummary/current` | `climbs[]` (`climbId`, `title`, `date`, `cancelled`, `teamLeader` = the climb's Team Leader(s), else Senior Team Leader, who remits; public on the climb page, `training` (Training record), `sessions[]` on trainings (`session`, `fees` picked, `expenses`; ADR 0020), `people`, `expected`, `verified`, `inReview`, `sponsored` (Training fees covered by a sponsor, ADR 0027), `refunds`, `expenses`, `budget` = planned costs, `outstanding`, `net` = verified − refunds − expenses, `donations` = cash pledged to the climb's drive, not club money, `handover` = remittance status from `climbCloseouts`), `merch[]` (`merchId`, `title`, `date` = order-by, `orders`, `pieces`, `expected`, `verified`, `inReview`, `outstanding`, `costs` from `merchCosts`, `net`, `paidByMonth`; ADR 0017), `events[]` from `eventExpenses` (`entryId`, `title`, `date`, `live` = has a public page, `expenses`, `budget`), `totals`, `updatedAt`; written only by `refreshFinanceSummary`; read by admins, BOT, ExeCom, TCom. No registrant names | `/finance` |
| `gear` | `name` 1–120, `photo?` (https link; public image in Storage `event-posters`), `total` 0–999, `holders?` ≤ 50 (`uid` = an existing account, `name` filled from it, `qty`, `due?` YYYY-MM-DD, `note`; holders see their own rows without the note through `listMyGear`; held ≤ total checked in the form), `notes?` ≤ 1000, `updatedAt`; officers (admins, BOT, ExeCom, TCom) read and write; optional `category`, `location`, `condition` (good, repair, retired), `checkedAt`, `tags`, `boughtAt`, `value` | `/gear` |
| `gearHistory` | `gearId`, `gear`, `uid`, `name`, `kind` took / returned / removed (item deleted), `qty`, `due`, `at`; written only by `onGearWritten`; officers read all, people their own; deleting an account blanks `uid` and the name here and in `gear.holders`; no expiry set yet | `/gear` Borrow history |
| `eventStaffAttendance/{eventId}__{uid}` | `eventId`, `uid`, `addedBy`, `updatedAt`: an officer or speaker who attended a training (a doc = attended; unticking deletes it). Apart from `eventParticipants`, which also opens materials, session fees and later-course eligibility. MMS members and calendar editors read; editors (admins, BOT, ExeCom, TCom) write | `/events/…`, member profiles |
| `publicPhotos/{uid}` | `url`: the member's current public photo copy (opt-in); functions only, no client access | — |
| `siteStats/public` | `accounts` (all sign-ups), `climbers` (distinct people on finished, non-cancelled climbs, no-shows out), `climbs` (non-cancelled), `climbsCompleted`, `updatedAt`; written only by `refreshSiteStats`. "Active members" waits on leads (item 14) | live counts on home |

### Every data export → where it lives (audit 2026-11-09)

| Export | Store |
|---|---|
| `openClimbs` | `climbs` (old-app shape). **Read live** on home + `/activities/open-climbs` (REST, by `startDate`: this Manila year onward, or one past year via `?year=`; 200 max). `startDate` / `endDate` must be Timestamps for the query (old `YYYY-MM-DD` strings display but aren't found: imports convert them). Plus every `status: planned` climb (start date may be `null`: dates to follow) and future published calendar entries of kind `climb` or `special` with no climb starting that day (listed as Announced, linking to `/events/:id`). Nothing yet → sample climbs |
| `announcements`, `officers`, `surveys`, `faqs`, `glossary` | same-name collections |
| `/about/leadership` (Execom, TComm, BOT, past presidents), `/about/committees` blocks | `officers`, `committees` (admins update them; page text stays in code) |
| `videos`, `gallery` | `media` |
| `socials`, `contactName`, `contactPhone`, `membershipEmail`, `previewNotice`, `motto`, `heroMeta`, `tickerItems`, `journey`, `joinSteps`, `stats`, `photoAlbumsUrl`, `headings` | `siteSettings/site` |
| `passportStats` | derived per member from `registrations` (no collection) |
| live counts | `siteStats/public` |
| `climbFinder`, `subpageContent`, program pages, `sitemap`, `legacyRedirects` | code (structured, reviewed; open item 24) |
| `photoCredits`, `searchIndex` | generated from code |

Personal data: [SECURITY](SECURITY.md#privacy-ra-10173).

**Usage data** (#156): each production page view writes an anonymous `pageViews` row (path, climb id, random per-tab session id, role `guest`, no account) and client crashes write `failedRequests`; both over REST, both expire after 90 days (`expireAt` TTL), as the privacy notice says. Off on preview, in dev and in tests. Admins see the top paths and recent errors on `/admin/insights`. Page speed (#439): one `webVitals` row per page load (route, LCP, INP, CLS; no session or account), also 90 days, shown as 75th percentiles on `/admin/insights`.
