# User guide

> - **Purpose:** What the site offers and how to get content changed.
> - **For:** Officers and leads · Members and guests · Site admins
> - **In short:** How to find things on the site, how admins update announcements, officers and other content in `/admin`, and how to ask for anything else to change.

Developers: [DEVELOPER-GUIDE](DEVELOPER-GUIDE.md).

## What's on the site

| Section | Has |
|---------|-----|
| Home | short summary: hero, each section's top 3 pages + "See all", upcoming climbs, news, how to join |
| Section pages (`/about`, `/explore`, …) | every page in that section |
| About · Explore · Activities · Training · Community · Media | subpages (history, mountains Top 100, BMC, Outreach, SART, albums, videos, surveys, glossary…) |
| Banner | "Preview site": content is sample until officers confirm it |
| My account (signed in) | one menu at the top right (phones: **Menu**): Profile, My climbs, Activities, Chats; Tasks and Page content for officers; Admin for admins; **Sign out**. The same pages show as tabs on every account page |
| Dark theme | follows your device's light or dark setting automatically; there is no switch on the site |

### Screenshots

Live site, 2026-11-09. Refresh: `node tools/screenshots.mjs` ([DEVELOPER-GUIDE](DEVELOPER-GUIDE.md#editing-content)).

| Page | Desktop |
|---|---|
| Home (`/`) | ![Home](../images/screenshots/home-desktop.jpg) |
| Section, e.g. About (`/about`) | ![About section](../images/screenshots/about-desktop.jpg) |
| Open Climbs + climb finder (`/activities/open-climbs`) | ![Open Climbs](../images/screenshots/open-climbs-desktop.jpg) |
| Mountains, Top 100 (`/explore/mountains`) | ![Mountains](../images/screenshots/mountains-desktop.jpg) |
| Glossary (`/about/glossary`) | ![Glossary](../images/screenshots/glossary-desktop.jpg) |
| News (`/media/news`) | ![News](../images/screenshots/news-desktop.jpg) |
| Surveys (`/surveys`) | ![Surveys](../images/screenshots/surveys-desktop.jpg) |
| Search (`/search?q=pulag`) | ![Search results](../images/screenshots/search-desktop.jpg) |

| Phone: home | Phone: About |
|---|---|
| ![Home on phone](../images/screenshots/home-mobile.jpg) | ![About on phone](../images/screenshots/about-mobile.jpg) |

Old Google Sites links redirect to the matching new page. **Search** (top right) finds any page, climb, news item, or MMS term.

## Getting content changed

1. Send the change to the site maintainer (Owee) with the **source** (officer list, fee memo, approved announcement).
2. Maintainer edits, checks, deploys. Live in minutes.
3. Never send passwords or IDs by chat/email.

Waiting on officers: [content needed](../solution-plan/SOLUTION-PLAN.md#content-needed-from-mms). When everything is confirmed, the preview banner comes off.

## Photo albums

Upload to the MMS Google Drive `Albums/YYYY-MM climb` folder, remove photos of anyone who opted out, share as "anyone with link, Viewer", send the folder link. Details: [SOLUTION-PLAN media](../solution-plan/SOLUTION-PLAN.md#media).

## Committee tasks (ExeCom, TCom, BOT, admins)

Sign in, open **My account → Tasks** (`/account/tasks`). Only admins and members of BOT, ExeCom or TCom see it. **New task**: title, committee, status (To do, Doing, Blocked, Done), owner, start and due dates (years 2020–2039), notes. Owners are people who hold a group; an admin gives groups under **Accounts and roles**. The table filters by committee, status and owner (including **My tasks** and **Unassigned**) and sorts by due date, title, status or committee; unfinished tasks past their due date are marked **Overdue** (by the Manila date), and ones due within two weeks say how soon. **Timeline** shows the same tasks (with the same filters) as bars from start to due, grouped by committee; a task with one date is a one-day marker, and tasks with no dates are listed under **No dates yet**. A task can also have a **checklist**, a **repeat** (finish it and the next week's or month's copy appears), a **related link** (or pick a **related climb** from the list), and notes with web links; open **Details** under the title to see them. Change a status right in the table row. Editing a task shows its **History**: what changed, who, and when. **Delete** can be undone for a few seconds. The timeline has a today line, zoom, and a legend; move a bar with the arrow keys (Shift for a week) or by dragging. A summary table counts tasks per committee, and the page remembers your view and filters. A note at the top tells you how many of your own tasks are overdue or due in the next 7 days (**Show my tasks** filters to them). Shortcuts: N new task, T table, L timeline. **Download CSV** saves the tasks the filters show, for committee meetings. Everyone in these groups can edit any task. Decision: [ADR 0012](../adr/0012-COMMITTEE-TASK-TRACKER.md).

## Calendar of Activities

`/activities/calendar` opens with **Upcoming events** cards, like Facebook events: type, date, where or who, and **Details**, **Add to calendar** and **Share** (a shared link opens that event). Signed in, press **Going** or **Interested**; press it again to take it back. The card shows how many are going and interested, never names. An activity can have a **poster**: officers add it under **My account → Page content** (Calendar entry → **Upload poster**, or paste an https image link). It shows as the card's cover and in full at the top of **Details**; tap it to open the full-size image. **Details** reads like a Facebook event: poster, date, title, Going / Interested, Add to calendar, Share, then the details with how many are going. Signed in, **Edit event** turns the same window into an editor for just that activity (a sample activity starts a new Calendar entry filled in from it); save it and the calendar reloads with the change. Your group's rights decide whether you may edit or publish it. A published event takes the place of the planned (sample) event with the same title or dates; the other planned events stay. Reviewers can turn every planned event into a real one with **Publish the N planned calendar events** on Page content. The selected day's list and the month grid show each event's poster as a small picture. Admins also get **Remove event** in the window (asks first); a removed planned event stays hidden. Every dated **Open Climb** shows on the calendar too (type Open Climb); its **Details** has **View climb and sign up** instead of Going / Interested, and a climb takes the place of a planned event with the same title or dates. Climbs are changed under Admin → Climbs, not with Edit event. Below are the month calendar and the full timeline. Decision: [ADR 0013](../adr/0013-EVENT-RSVPS.md).

## Chats

Sign in, open **My account → Chats** (`/account/chat`). You see your committee's chat (BOT, ExeCom or TCom) and any group an admin added you to; admins see every chat and can press **New group** to make one and pick its people (**Edit group** changes or deletes it). Type and press **Enter** to send (**Shift+Enter** for a new line). Hover a message (or tap on a phone) for **React**, **Edit** (your own) and **Remove** (your own; admins can remove any). New messages show within a few seconds; a dot marks chats with something new since you last opened them on this device. On a computer, a chat bubble sits at the bottom right of every page (with a count of chats that have something new): open it to read and reply without leaving the page, or press **Full view**. Messages are deleted after a year. Your profile photo (**My account → Profile**, upload) shows beside your name in chats and tasks to signed-in members only; a photo uploaded before 2 December 2026 stays private until you upload it again. Admins can add or change a member's photo from **Admin → Accounts and roles** (open the person). **Profile** also shows your role (Member or Admin, plus BOT, ExeCom or TCom) and your climb record: climbs joined, pending or waitlisted, cancelled, no-shows and total paid; admins see the same for each person. In **Admin → Accounts and roles**, each row shows the person's photo; open the person and press **Contact, emergency and health details** to see what they filled in on their Profile (mobile, birth date, address, emergency contact, experience, medical notes, batch, tribe). Each time an admin opens it, that's recorded in the audit log. Under **Membership**, an admin sets **Account type** (Member or Guest), **Membership stage** (Trainee, Probationary or Full-fledged member) and **Member since** (year); guests have no stage or year. Members see this on their Profile but can't change it. **Site access** is separate: Admin or Standard, plus BOT, ExeCom or TCom. Decision: [ADR 0014](../adr/0014-GROUP-CHAT.md).

## Open Climbs

The schedule on `/activities/open-climbs` lists upcoming climbs, climbs completed this year, and any past year (**Past years** picker). Each live climb has its own page, `/climbs/<id>`: dates, stats, photos (tap for full screen), weather forecast from 16 days before (plus PAGASA / Windy links), trail maps (AllTrails, Komoot or Google Maps; tabs for alternate routes), water-source note, day-by-day itinerary, packing list, Leave No Trace, and **Share this climb** (phone: Share… for Messenger, Viber and others, plus Instagram story; any device: Facebook, Copy link). **Add to calendar** downloads an all-day calendar entry for upcoming climbs. Climbs come from the Open Climbs database; until climbs are loaded the schedule shows labelled samples.

**Adding or editing a climb (admins):** sign in, open `/admin` → **Climbs** (newest first, labelled date · name · status). Start as **draft** (hidden), fill name, location, type, start date and what you know (difficulty as N/9, trail class 1–6, distances, packing list one item per line, photo links one per line, map links), then set **open**. Mark **completed** after the climb, **cancelled** if called off (hidden from lists, its link explains), or pick **postponed**. Past years: enter them the same way with their real dates. **Mountains** (`/explore/mountains`): the 200 highest peaks update themselves every Monday from Wikipedia. To rate one, open **Admin → Site content → Mountains**, pick the peak, set **Type**, **Trail class** and a note. **Leadership** (`/about/leadership`): add officers in **Admin → Site content → Leadership**; **Photo** (upload or https link) and **Batch** (e.g. BMC 2015) are optional and show on the page when filled in. Names and elevations can't be edited there: fix them on Wikipedia. **Poster**: press **Upload poster** (or paste an https image link); it shows on the climb page and on the calendar. Until one is added, the calendar (cards, month grid, day list, event pop-up) shows the MMS "Upcoming event, details to follow" sample poster. Signed in, **+ Add event** on the calendar adds an event on the selected day (TCom sends it for review; reviewers publish). A **Before opening this climb** box lists what's still missing (dates, slots, fees, GCash details, officers, description). In **Climb officers**, pick each officer's **Account** so their profile photo shows when visitors click their name on the climb page (photos only for signed-in members; guests see initials). Clicking an officer opens their card: photo, role on this climb, club posts from Leadership, and their other MMS climbs. `tools/admin/link-climb-officers.mjs` links officers to accounts by exact name (dry run first; `--apply`). **GCash / QR Ph code** (Fees and payment): press **Upload QR code** or paste the image link. `npx tsx tools/admin/check-climbs.ts` lists climbs whose saved data the editor would reject; `tools/admin/fix-climb-fields.mjs` turns text elevations ("1,408", "150 m") into numbers and clears blank "Postponed?" values (dry run first; `--apply`). Lists (**Fees**, **Climb officers**, **Itinerary**, **Trail routes**) are small tables: **Add row**, ↑ to reorder, **Remove**. Fees: amount in pesos or TBA; tick **Optional** for extras (transport, meals) and **Guest fee** for the fee only guests pay. Selling transport? Put "transport" in the fee's name and list **Transport pickup points** (one per line); then **Transport and pickup points** under Registrations lists everyone riding and lets you pick each rider's pickup, which they see in My climbs. The editor is split into sections (Basics, Dates, Mountains and route, Itinerary, About and photos, Preparation, Required documents, Climb officers, Fees and payment, Announcements, Maps, Outreach); in the pop-up the poster is the banner at the top. **Mountains and route**: pick **Peaks** (single, twin, trilogy, circuit) and **Route** (backtrail, traverse, loop), and add one card per summit under **Mountains on this climb** with its own elevation, difficulty, trail class, jump-off, jump-off to peak, round trip, elevation gain and recommended days (fill what you know). The route and summit names show under At a glance; each summit's card shows on the climb page under **Mountains on this climb**. **Itinerary**: **+ Add day**, then **+ Add activity** under each day; rename a day in its heading (long names fit). **Photos**: **Upload photos** takes several at once, or paste links one per line; thumbnails show with **Remove**. Every climb page shows the same sections, even before they're filled in ("posted soon"): **Fees** with **Payment due by**, **Requirements**, **Itinerary**, **Weather & forecast**, **Water source information**, **Things to bring** and **Leave No Trace**; cancelled climbs skip the itinerary, weather and water. Changes show on the public pages right away. Signed in as an admin, each climb page also has **Registrants** (opens its registrations) and **Edit climb** (edits that climb right there in a pop-up; the page reloads after **Save**). Pick a saved climb and use **Registrations, payments, CSV →** to see who registered: change a registration's status (pending, confirmed, waitlisted, cancelled, rejected), open receipts, **Verify** or **Reject** each payment (your email and the time are recorded), set **Pre-climb meetings and resources** (only registrants see them, with the list of who's joining), add **notes**, **Add walk-in** for someone who joined without registering online (cash received is recorded as paid), and **Download CSV** for the LGU or jump-off list. **Contacts** (on the climb's registrations page): list the guides, tourism/LGU office, barangay, jump-off or homestay, transport and park contacts with mobile and notes (rates, schedule, tips). Only admins see them. When you open a later climb to the same mountain, contacts from earlier climbs show under **From earlier climbs to this mountain**: press **Add** to reuse one, then **Save contacts**. **Upcoming climbs** (top of `/admin`) shows each coming climb with slots left, confirmed, pending, waitlist and payments to review; click one for its registrations. **All registrations** searches every climb by name, email, mobile or climb, filters by status, and downloads what you see as CSV. Edit on www.metropolitanms.org: the preview site is read-only.

### Coming


**My details** (`/account/details`, linked from My Climbs): your contact, emergency contact and health notes, plus optional BMC batch and Sportsfest tribe. Only you and the officers of your climbs can see them.

Registration, payments, and My Climbs move here from `mms-open-climbs.web.app` (same login). Until the switch, register on the old site. Plan: [Open Climbs migration](../solution-plan/SOLUTION-PLAN.md#open-climbs-migration).

## Accounts officers hold

MMS Gmail (primary owner of Cloudflare, Firebase, Namecheap, Drive). 2-step verification on; recovery known to ≥ 2 officers; hand over at turnover ([SECURITY](SECURITY.md#accounts)).
