// #173 admin manual (/admin/help): what officers do on this site, in order of a climb's life. **bold** via RichText.
import type { HelpTopic } from './helpGuide';

export const adminHelpTopics: HelpTopic[] = [
  {
    id: 'access', title: 'Getting admin access',
    steps: [
      'Sign in on `/admin`. Admin rights are given in the Firebase console by the site owner; ask them if you see “not an admin”.',
      'Edit on **www.metropolitanms.org**: the preview site is read-only.',
      'The tabs under the page title move between tools: **Climbs**, **Tasks**, **Content**, **Finance**, **People** and **System**; the row of buttons below picks a page inside the tab. Officers who aren’t admins see Tasks, Content and Finance only.',
    ],
  },
  {
    id: 'set-up', title: 'Setting up a climb',
    steps: [
      'Off site, check previous contacts and confirm access and permit requirements with the LGU or land manager. Arrange providers, plan the itinerary and capacity, and agree on fees based on estimated expenses. The site does not make bookings or obtain permits.',
      'Open **Climbs** and tap **New**. Start as **draft** (hidden from the public).',
      'Fill name, location (town, province), type, start and end dates, slots, difficulty (N/9) and trail class, and what you know of the profile.',
      { text: 'Use the small tables for:', details: ['**Fees**: amount in pesos or TBA; tick **Optional** for extras, **Guest fee** for the fee only guests pay', '**Climb officers**: role and name', '**Itinerary**: one row per activity; same day name in a row = one day', '**Trail routes**: AllTrails / Komoot / Google Maps links per route'] },
      'Payments go to the **MMS QR** (Site settings → Payment); fill the GCash fields only if this climb is paid elsewhere (never a personal wallet). Tick the **required documents** with their template links, and switch on an **outreach donation drive** if there is one.',
      'Review **Before opening this climb** for missing site details. Confirm the manual arrangements too, then set the status to **open** when ready.',
    ],
  },
  {
    id: 'running', title: 'Running registrations',
    steps: [
      '**Upcoming climbs** at the top of `/admin` shows slots left, confirmed, pending, waitlist and **payments to review**. Click a climb to open its registrations.',
      'Change each registrant’s status (pending → confirmed, waitlisted, cancelled, rejected). A full climb waitlists new registrations automatically.',
      'Open each receipt and **Verify** or **Reject** the payment. Your email and the time are recorded; paid totals update by themselves.',
      'Add **notes**, **Add walk-in** for someone who joined offline (cash received is recorded as paid), and set **Pre-climb meetings and resources** (registrants see them).',
      '**All registrations** finds anyone across climbs by name, email, mobile or climb.',
      'Many at once: tick registrants, pick an action (confirm, waitlist, cancel, verify submitted payments), press **Review**, check the list, then apply. Each change goes to the audit log.',
    ],
  },
  {
    id: 'climb-day', title: 'Climb day and after',
    steps: [
      'Confirm participants and headcount, brief the team and use **Print climb-day sheet** before losing coverage. The sheet and **Download confidential CSV** are internal only. If an LGU requests a manifest, share only the required fields separately.',
      'After every completed Open Climb, prepare a post-climb report and a financial report for ExeCom. Record any shortfall and hand over remaining funds. In-site filing and reminders are planned.',
      'After the climb set the status to **completed**. Confirmed participants can then rate it; quote good ones under **Reviews** (with their consent).',
      'Postponed? Pick **postponed** and update the dates. Cancelled? Set **cancelled**: it leaves the lists and its link explains.',
    ],
  },
  {
    id: 'checks', title: 'Checks and follow-ups',
    steps: [
      'On a climb’s page, **Payments and fees** shows **Collection by fee** (what each fee line should bring in and what verified money covers) and a **Money check**: yellow lines flag anyone overpaid and any payment status that doesn’t match its payments.',
      '**All registrations** → Payment → **Overpaid** or **Status doesn’t match payments** finds the same rows across climbs. Filters stay in the address: copy the link to share the view.',
      'Admins: **Climb history** on a climb’s page lists every logged change to the climb and its registrations. The **Audit log** filters by who, action, what it is about (**On**) and dates.',
      '**Treasurer** totals every climb (in review and outstanding in yellow) and downloads a CSV.',
      '**Post-climb reports** (admins and ExeCom) counts reports awaiting review, with corrections requested, not filed, overdue or without an officer link. Use **Show** and **Search climb**; approved reports fold away.',
      '**Gear** totals what MMS owns, what is out and what is in storage. **Who has gear** lists each person’s pieces: use it to chase returns. Set **Due back** on a holder’s row: late gear is listed at the top from the day after, and the person sees it on their Profile and gets a notification the day before, the day after, then weekly. **Borrow history** shows who took and returned what; it records itself. **Import from a spreadsheet** adds many items at once from a CSV and shows them before saving. Open an item → **Upload photo** → **Save** so it is easy to identify in the list.',
    ],
  },
  {
    id: 'content', title: 'Site content',
    steps: [
      'Announcements, Committees, Surveys, FAQs, Glossary, Media, Reviews and Site settings each have a tab in **Content → Site content** (`/admin/site-content`). Changes show on the public pages right away.',
      '**Leadership** (positions and terms): open **Users**, click the person, then **MMS roles → Leadership positions and terms**. Press **Add position**, pick the committee, position and term. It moves to past officers once the term’s years are over; untick **Serving now** if they step down early.',
      '**Release notes** tell members what changed on the site: publish one and members see it under **What’s new**.',
      'Only enter facts the officers have confirmed: names, fees, dates and trail classes.',
    ],
  },
];
