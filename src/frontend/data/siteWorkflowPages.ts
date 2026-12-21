interface WorkflowPage {
  name: string;
  audience: string;
  use: string;
  data: string;
  to?: string;
}

const page = (name: string, audience: string, use: string, data: string, to?: string): WorkflowPage => ({ name, audience, use, data, to });

export const workflowPages = [
  {
    title: 'Public information and discovery',
    pages: [
      page('Home', 'Everyone', 'Discover MMS and find the main programs, current highlights and paths into the rest of the site. On every page, a banner says when the device is offline and reloads failed content on reconnect. A page left open across a release reloads itself once instead of showing an error.', 'Published site settings, home content, events and announcements.', '/'),
      page('About MMS', 'Everyone', 'Read the story, mission, history and glossary, and understand how MMS is organized.', 'Confirmed program and site copy, leadership terms and committee records.', '/about'),
      page('Leadership and Committees', 'Everyone', 'See published positions, terms and committee heads; open a linked member card for more context.', 'User accounts supplies linked leadership and membership details. Published cards do not assign permissions.', '/about/leadership'),
      page('Explore', 'Everyone', 'Look up mountains, trail guides, destinations and the historical climb log. Use the climb schedule separately to find a climb you can join.', 'Mountain data, guide and destination content, and historical climb records.', '/explore'),
      page('Community', 'Everyone', 'Find MMS members, outreach, conservation, volunteering and Search and Rescue information.', 'Published program content; dated activities are scheduled through the calendar.', '/community'),
      page('Media', 'Everyone', 'Browse news, testimonials, photos, videos, publications and archives.', 'Published media, announcements and approved stories or reviews.', '/media'),
      page('Join MMS', 'Everyone', 'Read membership pathways, benefits and how to contact the team. Signing up for the site is separate from joining MMS.', 'Membership guidance, inquiries and later membership verification by admins.', '/membership/join'),
      page('Member benefits', 'Everyone', 'Review the benefits available to MMS members.', 'Published membership benefits and related guidance.', '/membership/benefits'),
      page('Search', 'Everyone', 'Find public site pages and published content using the site search. Accents are ignored (pena finds Peña); suggested searches show when the box is empty or nothing matches; Show all lists every result past the top 20.', 'The public search index.', '/search'),
      page('Help', 'Everyone', 'Follow account, climb and member help topics. Read the beginner guide and privacy notice for related questions.', 'Help content and links to the beginner guide and privacy notice.', '/help'),
      page('Beginner climb guide', 'Everyone · first-time climbers', 'Learn what to prepare and what to expect on a first Open Climb.', 'The published beginner guide and Leave No Trace information.', '/activities/open-climbs/guide'),
      page('Surveys', 'Members and guests', 'See current surveys and open a form when one is accepting responses.', 'Published survey links and their open/closed state.', '/surveys'),
      page('Privacy notice', 'Everyone', 'Read how MMS handles personal information before creating an account or registering.', 'The published privacy notice.', '/privacy'),
      page('Photo credits', 'Everyone', 'Review attribution for images used on the site.', 'Generated photo-credit data and its source records.', '/credits'),
    ],
  },
  {
    title: 'Calendar, climbs and training pages',
    pages: [
      page('Calendar of Activities', 'Everyone · authorized editors', 'Browse upcoming cards, month, day and timeline views. Editors create or edit calendar entries. Eligible dated climbs appear without being entered twice.', 'Published calendar entries, planned samples and climb records. Opens an event or climb detail page.', '/activities/calendar'),
      page('Event details (/events/:id)', 'Everyone · restricted trainee details', 'Read one calendar event’s dates, location and agenda. Training details add officers, activities and needs. A training hike can have an itinerary and climb officers.', 'Public event details are separate from meeting links, materials and actual expenses. The local release limits fee access to eligible trainees and authorized officers.'),
      page('Upcoming Climbs/Hikes', 'Everyone', 'Browse the next scheduled climbs and hikes.', 'Upcoming climb and event records.', '/activities/upcoming'),
      page('Special events', 'Everyone', 'Browse anniversary climbs, expeditions and signature events.', 'Published Special events and related climb records.', '/activities/special-events'),
      page('Open Climbs/Hikes', 'Everyone', 'Browse the published Open Climb schedule and past climbs; use the finder to choose what fits. Filter upcoming climbs by type; “Only N slots left” at three or fewer; past years show how many climbs were recorded.', 'Climb records filtered by status and type. Training Climbs are surfaced separately.', '/activities/open-climbs'),
      page('Climb details (/climbs/:id)', 'Everyone · some gated information', 'Review route, itinerary, officers, fees, transport and requirements. Follow the registration action when eligible; members and registrants may see additional information. Itinerary times are labelled Philippine time (UTC+8) for visitors abroad.', 'The climb supplies the plan. Registration state and access determine which private panels and actions appear.'),
      page('Climb registration (/climbs/:id/register)', 'Eligible signed-in accounts', 'Send a registration, waiver and fee choices. Open Climbs can accept party guests. Training self-registration requires an MMS member account; the local release additionally checks the intake and BMC Proper attendance for later courses.', 'Creates the registration the officer reviews and the registrant sees in My climbs.'),
      page('Training course pages', 'Everyone', 'Understand each course, see upcoming sessions and, on BMCM, find Training Climbs.', 'Published course copy, calendar entries with a matching course tag, and applicable climb records.', '/training'),
      page('Trainee tracker', 'Admin · authorized committees', 'View a BMCM batch, check attendance and readiness, and set the oath-taking event.', 'Calendar requirements, trainee rosters and training climb attendance; not a finance report.', '/training/trainees'),
      page('Merchandise and item pages', 'Everyone · signed-in buyers', 'Browse open items, select options and place an order before its deadline.', 'Item and order records; payment proof and status continue in My orders.', '/activities/merch'),
      page('Merchandise item (/merch/:id)', 'Everyone · signed-in buyers', 'Review one item’s options and deadline, then place an order if ordering is open. The last three days are flagged; your earlier orders for the item are listed; the total counts pieces; your Profile mobile is prefilled.', 'The selected merchandise item and the buyer’s separate order record.'),
      page('Sportfest scoreboard', 'Authorized viewers', 'Check tribe standings and game results.', 'Scores from the separate Sportfest management page.', '/activities/sportfest'),
    ],
  },
  {
    title: 'My account pages',
    pages: [
      page('Sign in', 'Visitors with an account or signing up', 'Use email/password or Google. Use account recovery if you cannot sign in.', 'Authentication establishes identity; membership, site role and committee groups are separate.', '/account/sign-in'),
      page('Member login', 'Visitors', 'Open the member sign-in entry point; it links to the same account sign-in page.', 'The public sign-in link; it does not change membership or account permissions.', '/membership/login'),
      page('Profile', 'Signed-in account holder', 'Manage your contact and emergency information, profile choices and relevant account details. It counts the details a climb registration needs, tags blank ones in yellow, and shows unsaved changes; Save stays off until something changes.', 'Your saved details can prefill new registrations. Admin-managed membership controls eligibility.', '/account/details'),
      page('My climbs', 'Signed-in registrant', 'See registration status and fee choices; upload proofs and required documents, review receipts and follow available cancellation actions. The top line counts active registrations and what is still to pay across them.', 'Your registration, current climb fees, payment verification and private registrant resources.', '/account/climbs'),
      page('Training assignments (My climbs section)', 'Signed-in linked speakers and officers', 'Review published Training sessions or Training Climbs where your account is linked as a speaker or officer.', 'Assignments link by account identity; they do not create trainee enrolment or a payment request.', '/account/climbs'),
      page('Print waiver (/account/climbs/:regId/waiver)', 'Authorized registrant', 'Open or print the waiver for a particular registration.', 'That registration’s recorded waiver and climb information.'),
      page('My orders', 'Signed-in buyer', 'Check merchandise orders, upload proof and monitor status. The top line shows what is left to pay and what is paid; cancelling asks once more; cancelled orders are folded.', 'Your orders and manager payment review.', '/account/orders'),
      page('Activities', 'Signed-in account holder', 'View your own activity history in one place.', 'Records associated with your account, rather than the public schedule.', '/account/activities'),
      page('What’s new', 'Signed-in account holder', 'Read site release notes published for account holders. Notes since your last visit are tagged New; the newest three are open and older ones fold; search the updates.', 'Published release notes, edited by admins.', '/account/whats-new'),
      page('Chats', 'Authorized signed-in accounts', 'Read and send messages in rooms you can access. Unread chats come first, then the most recent; find a chat when the list is long; jump to newest when new messages arrive while scrolled up.', 'Room membership and messages, separate from public event announcements.', '/chat'),
    ],
  },
  {
    title: 'Officer and administrator tools',
    pages: [
      page('Climbs admin', 'Admin · contributor', 'Record the confirmed climb plan, fees, slots and requirements. Arrange contacts, permits, logistics and quotes outside the site. The dashboard lists climbs by status with slots and payments to review (yellow when full or waiting); find a climb by title, place or type.', 'Feeds the climb page, calendar, registration and Finance.', '/admin'),
      page('Committees', 'Admin', 'Review and maintain the committee records and committee heads; account-group permissions are managed separately in User accounts.', 'Committee membership and published head links, not chat history or task decisions.', '/admin/committees'),
      page('Climb operations (/admin/climbs/:id)', 'Climb managers · TCom on Training records', 'Manage roster, statuses, walk-ins, proofs, refunds, services, transport, meetings, actual expenses and the field print action. Payments shows Collection by fee and a Money check (overpaid registrants, statuses that disagree with payments). Admins maintain reusable Contacts, add tasks from a template and open Climb history.', 'Registration and expense records, climb-specific logistics and the financial report.'),
      page('Climb-day sheet (/admin/climbs/:id/sheet)', 'Authorized climb managers', 'Print the confidential roster before leaving coverage and verify registration status, party size and guest requirements.', 'The sheet labels pending and confirmed parties and gives each person a paper Present box. It does not save attendance to the site. It shows when it was printed, a Pickup column when pickups are assigned, an option to group by pickup point, and pending status and unsigned waivers in yellow.'),
      page('All registrations', 'Authorized climb managers', 'Search across recent climb registrations, filter (including Overpaid and Status doesn’t match payments), review or take supported bulk actions. Filters stay in the link, so a view can be shared.', 'The same registration records as the per-climb page; the officer’s changes are logged.', '/admin/registrations'),
      page('Page content', 'Authorized contributors and reviewers', 'Draft, submit, review and publish content including calendar entries, depending on access.', 'Published content updates the corresponding public pages; drafts do not replace them.', '/content'),
      page('Site content', 'Admin', 'Manage site settings, announcements, content lists and program pages. Upload the organization’s approved payment QR there.', 'Updates public pages and the default payment instructions used by climb and merch flows.', '/admin/site-content'),
      page('User accounts', 'Admin', 'Review accounts, set membership and roles, and manage linked leadership terms. See last sign-in, sign-in method and email verification; disable or re-allow sign-in without deleting records.', 'Changes eligibility, committee tool access and published leadership where linked.', '/admin/users'),
      page('Members and Committees', 'Admin', 'Find member profiles and review society assignments and roles. Committees: add people (MMS members listed first, searchable; roster placeholders left out), see each member’s batch, a yellow flag on non-members, and download a CSV.', 'Account membership, officer links and activity history; not the public directory.', '/admin/members'),
      page('Tasksboard', 'Admins · BOT, ExeCom and TCom', 'Prepare for committee discussions from filtered tasks. Capture agreed actions with owners and due dates; use meetings or Chats for the discussion itself.', 'Assigned tasks appear on Profile and can trigger an in-app notification. History records task edits, not official committee decisions.', '/admin/tasks'),
      page('Gear', 'Authorized officers', 'Record inventory, assigned holders, quantities and notes. Remove or update the holder row when items return. Totals show owned, out and in storage; Who has gear lists each person’s pieces for chasing returns; download a CSV.', 'The organization’s gear records; out and in-storage counts come from current holder assignments.', '/gear'),
      page('Finance', 'Authorized finance users', 'Review climbs, training and merch results, compare receipts in review with actual collections, and export supported totals.', 'Registrations, payments, refunds, expenses and orders. Training session lines show selected fees and tagged costs.', '/finance'),
      page('Treasurer', 'Admin', 'Review the treasurer’s view of climb payment activity and unresolved amounts, with totals across climbs and a CSV.', 'Climb payment data; open the underlying activity to verify individual entries.', '/admin/treasurer'),
      page('Open Climb closeouts', 'Admins · ExeCom', 'Review filed post-climb and financial reports. Tiles count reports awaiting review, with corrections requested, not filed, overdue or without an officer link; filter by stage or climb. Approved reports are folded.', 'Closeout filings and their review outcome; the printable report follows the MMS template. Before anything is filed it shows an automatic draft built from the climb’s records.', '/admin/closeouts'),
      page('Contacts', 'Admins and contributors', 'Find guides, tourism offices, homestays and transport saved on any climb; search, filter by role, download CSV.', 'Read-only view of each climb’s Contacts panel; edit them on the climb page.', '/admin/contacts'),
      page('Merch admin (/admin/merch/:id)', 'Admin', 'Manage orders for an item, review payment proofs and update order status. Show receipts to check, unpaid, paid or cancelled orders and search buyers; the CSV exports what is shown.', 'Buyer order records and Finance summaries.'),
      page('Sportfest admin', 'Admin', 'Maintain events, participants or scores for the scoreboard. Tiles count the year’s games; completed games without results are flagged in yellow; deleting a game asks first because its results go too.', 'The member-facing Sportfest view.', '/admin/sportfest'),
      page('Audit log', 'Admin', 'Review recorded site actions and who made them; filter by who, action, what it is about (On) and dates.', 'Audit records; formal post-climb committee audits are a separate process.', '/admin/audit'),
      page('Insights', 'Admin', 'Review site signals and operational issues. Jump links move between sections; recent errors group repeats with a count and last-seen time, or list every error, and download as CSV.', 'Site monitoring and insights records.', '/admin/insights'),
      page('Anatomy of the MMS Site', 'MMS members, officers and admins', 'Follow the member-facing paths and officer handoffs through step-by-step diagrams and a text alternative. Nested details keep the parent step and show labeled outcomes.', 'Current site behavior, manual work outside the site, and planned features are marked separately.', '/admin/workflow'),
      page('Site map', 'Admin', 'Find site features and see their content status, missing data or sample copy. The list view filters by status and searches pages.', 'Site data checks. Site workflow instead explains how people and records move through the site.', '/admin/sitemap'),
      page('Officer guide', 'Authorized officers', 'Follow task-level instructions for operating climbs and publishing site content. Jump to a topic or search the guide; Checks and follow-ups covers the money check, filters, closeouts and gear.', 'The Site workflow explains relationships and handoffs; the guide explains the steps to perform a job.', '/admin/help'),
    ],
  },
];
