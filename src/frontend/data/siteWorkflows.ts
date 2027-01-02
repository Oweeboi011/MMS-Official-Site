import { supportingDiagrams } from './siteSupportingWorkflows';
import { step, workflow, type SiteWorkflow } from './workflowModel';

const diagrams = {
  overview: workflow({
    id: 'overview', title: 'Site overview',
    intro: 'Start here to see how visitors, account holders, and officers use the site. The other diagrams explain each major handoff.',
    audience: 'New visitors, members and officers',
    startHere: 'Begin with the public pages if you are new. Sign in only when the next action needs your account; use the other topics to follow a full climb, training, payment or officer process.',
    steps: {
      discover: step([1, 0], 'Discover MMS', 'Visitor', 'Visitors can read about MMS, its communities and programs, use the climb finder, and find dates on the calendar without signing in.', { link: { to: '/activities/calendar', label: 'Activity calendar' } }),
      account: step([1, 1], 'Sign in', 'Member or guest', 'An account lets someone register, track orders and activities, or use account tools. A site account is not MMS membership; the account’s membership type and assigned roles control access.', { link: { to: '/account/details', label: 'Account profile' } }),
      climbs: step([0, 2], 'Join an Open Climb', 'Member or guest', 'Find an eligible climb, register, provide requirements and submit payment. Officers manage capacity, verification, logistics and completion.', { link: { to: '/activities/open-climbs', label: 'Open Climbs' } }),
      training: step([1, 2], 'Take part in training', 'Trainee · TCom', 'Course pages and the calendar show sessions; Training records handle enrolment and payment. A session roster and a climb registration are different records.', { link: { to: '/training', label: 'Training programs' } }),
      merch: step([2, 2], 'Order merchandise', 'Buyer · merch manager', 'Find an open item, order it, upload payment proof and track the order. Managers review orders, verify payments and coordinate fulfilment.', { link: { to: '/activities/merch', label: 'Merchandise' } }),
      operations: step([1, 3], 'Run and review the site', 'Officers · admin', 'Authorized teams edit content, run activities, manage accounts, track tasks, and review registrants and finance. An admin can use the Site map for content gaps and the Audit log for recorded actions.', { link: { to: '/admin/sitemap', label: 'Site map' } }),
    },
    connections: [['discover', 'account'], ['account', 'climbs', 'Open Climbs'], ['account', 'training', 'Training'], ['account', 'merch', 'Merchandise'], ['climbs', 'operations'], ['training', 'operations'], ['merch', 'operations']],
  }),
  calendar: workflow({
    id: 'calendar', title: 'Event calendar',
    intro: 'The calendar is a combined schedule, not a second source of records. How an event gets on the calendar determines where to edit it and what its detail page can do.',
    audience: 'Anyone finding an activity; officers publishing one',
    startHere: 'Visitors start by finding a date and opening its event or climb page. Editors start by identifying which source record owns the activity, then publish or update that record.',
    steps: {
      choose: step([1, 0], 'Choose the source', 'Activity organizer', 'Use a climb record for a climb with registrations. Use a calendar event for a meeting, training session, outreach or another organization activity. A calendar training session can include a hike without becoming a climb record.', { kind: 'decision' }),
      climb: step([0, 1], 'Dated climb record', 'Climb manager', 'Create or edit in Climbs admin. The schedule uses the climb’s own dates, title, poster and status. An eligible dated climb appears on the calendar and links to its climb page. Fix it in the climb editor, not in the calendar editor.'),
      event: step([1, 1], 'Calendar event', 'Content editor · reviewer', 'Use Add event or Page content. Enter title, type, dates, place, poster (shown whole on the event page, after the details) and details; a Training event adds course fields; other events can list their team by shift, linked to MMS accounts. Names are public, so list only people who agreed. Any event can add photos with captions, such as a route map. Publish saves it to the public schedule.', { detailWorkflow: 'publishing' }),
      sample: step([2, 1], 'Planned sample event', 'Reviewer', 'A labelled sample gives a provisional schedule. Editing from it makes a calendar entry. A matching published entry replaces its sample; unrelated samples remain. Only promote or remove an event after confirming that it is the intended record.'),
      merge: step([1, 2], 'Build the combined schedule', 'Site', 'The upcoming cards, selected day, month grid, and timeline use the combined schedule. Climb records can replace matching calendar events. Share links go to the activity rather than locking the viewer to a calendar month.', { kind: 'automated', link: { to: '/activities/calendar', label: 'Calendar of Activities' } }),
      climbPage: step([0, 3], 'Open the climb page', 'Visitor · registrant', 'The climb page shows its plan, fees and requirements. Registration, payment and documents continue through the climb and My climbs, not through the calendar.'),
      eventPage: step([1, 3], 'Open the event page', 'Visitor · trainee', 'A calendar event has its own detail page. A training page can add agenda, speakers, officers, requirements and private trainee materials. The public event page does not grant roster access.'),
      course: step([2, 3], 'Feed the training schedule', 'Site', 'The event’s course tag also feeds Upcoming sessions on that training program. Renaming or rescheduling an event should preserve its roster identity. Verify old associations rather than creating a duplicate event or roster.', { kind: 'automated' }),
    },
    connections: [['choose', 'climb', 'Climb'], ['choose', 'event', 'Event'], ['choose', 'sample', 'Sample'], ['climb', 'merge'], ['event', 'merge', 'Published'], ['sample', 'merge'], ['merge', 'climbPage', 'Climb'], ['merge', 'eventPage', 'Event'], ['merge', 'course', 'Training tag']],
  }),
  accounts: workflow({
    id: 'accounts', title: 'Accounts and access',
    intro: 'Identity, MMS membership, committee access and published leadership are separate. Changing one does not automatically grant the others.',
    audience: 'New account holders, members and admins',
    startHere: 'If you are new, create or recover your own account and complete Profile. If you need membership, public role information or officer access, follow the separate path rather than changing your sign-in.',
    steps: {
      signIn: step([1, 0], 'Sign in or create an account', 'Visitor', 'Use email/password or Google sign-in. An account identifies a person to the site; it is neither MMS membership nor authorization to manage the site. If another account has your name, a notice shows its email partly hidden: keep one email and ask an admin to merge.', { link: { to: '/account/sign-in', label: 'Sign in page' }, detailWorkflow: 'account-setup' }),
      profile: step([1, 1], 'Set up profile details', 'Account holder', 'Under Profile, maintain your contact, emergency and other saved registration details. These can prefill a new climb registration; check them before submitting. A public leadership entry is not a copy of your private profile.', { link: { to: '/account/details', label: 'Profile' } }),
      access: step([1, 2], 'Check eligibility and permissions', 'Site · admin', 'The site checks account type, site role, committee groups and the current activity. Admins maintain account access. Being named as a speaker or officer in a public event does not by itself grant management rights.', { kind: 'decision' }),
      self: step([0, 3], 'Use your own account pages', 'Signed-in member or guest', 'My climbs shows your registration, fees and documents; My orders shows merchandise orders; Activities and What’s new show account activity and site updates. You do not gain access to other people’s records.'),
      member: step([1, 3], 'Recognize MMS membership', 'Admin · MMS member', 'An admin records MMS membership, stage and batch. A guest account can use guest registration for Open Climbs; an MMS member account can qualify for member pricing and Training Climb registration. An account on the trainee roster controls private session links.'),
      staff: step([2, 3], 'Open authorized tools', 'Committee officer · contributor · admin', 'Role and committee membership determine which tools are available. For example TCom can manage Training records, contributors can manage climbs, and User accounts is admin-only. Menu visibility is not a substitute for permission checks.'),
      leadership: step([1, 4], 'Link published leadership', 'Admin', 'Record position, committee, term and linked account when publishing officer cards. The public presentation uses published leadership; permission assignments and private account fields are maintained separately.', { link: { to: '/admin/users', label: 'User accounts' } }),
    },
    connections: [['signIn', 'profile'], ['profile', 'access'], ['access', 'self', 'Own data'], ['access', 'member', 'Member eligibility'], ['access', 'staff', 'Management rights'], ['member', 'leadership'], ['staff', 'leadership']],
  }),
  preparation: workflow({
    id: 'climb-preparation', title: 'Climb preparation',
    intro: 'Officers arrange the climb outside the site, then record confirmed details. Use this checklist for Open Climbs and Training Climbs, and adapt it for training sessions with a hike.',
    audience: 'Climb leads, logistics and finance officers',
    startHere: 'Start before registration opens: assign owners, confirm the route and providers, prepare the ITI and cost estimate, then record confirmed facts on the correct climb or event.',
    steps: {
      scope: step([1, 0], 'Agree on the climb plan', 'Climb officers', 'Assign an officer to each job, including contacts, itinerary, participants and money.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Agree on the objective, route, dates, eligible participants and safe headcount. For a training hike, coordinate the class objectives and field requirements with TCom.'],
          ['record', 'Climb draft: record dates, route, slots, officers and the confirmed activity description. Task owners and due dates go in Tasksboard, not the public climb description.'],
        ],
      }),
      contacts: step([0, 1], 'Contact the LGU and providers', 'Logistics officer', 'Confirm access and permit requirements directly with the LGU or land manager. The site does not contact them, book services or obtain permits.', {
        kind: 'manual',
        substeps: [
          ['automated', 'Suggest saved contacts from earlier climbs to the same mountain when matches are available.'],
          ['manual', 'Call or message to confirm current contacts, access conditions and permit requirements. Arrange guides, transport and lodging where needed.'],
          ['record', 'Add a suggested contact or save an updated one in Contacts on the saved climb. Admins record the role, name, number and useful notes. Put only participant-facing requirements on the public page; keep permit confirmations and private logistics restricted.'],
        ],
      }),
      itinerary: step([1, 1], 'Prepare the itinerary (ITI)', 'Climb lead', 'Agree on the plan with the team and providers before posting it.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Work out assembly, pickups, jump-off, timetable by day, water and rest stops, turnaround or alternate plans and emergency coordination.'],
          ['record', 'Itinerary: enter times and activities by day in the climb editor or in the training event editor. For climbs, also update the jump-off, pickup points, water note and things to bring. Keep private briefing links in the gated editor.'],
        ],
      }),
      budget: step([2, 1], 'Estimate expenses and set fees', 'Finance officer · climb lead', 'A budget is for planning; it is not actual spending.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Confirm quotes and deposits for permits, guides, transport and lodging. Budget for the planned headcount and distinguish shared costs from costs participants pay directly. Agree on fees that apply to each group.'],
          ['record', 'Fees and payment: enter agreed charges and optional or guest-only flags where applicable. Expenses on Edit climb or Edit event: enter the planned Budget now and what was Spent later; only BOT, ExeCom and TCom see it.'],
          ['automated', 'Calculate registration estimates from applicable fee lines and choices.'],
        ],
      }),
      record: step([1, 2], 'Record the plan before publishing', 'Authorized editor', 'Save confirmed dates, officers, slots, ITI, pickups, requirements, fee lines and payment instructions on the draft. For a training session with a hike, use the event editor and link its Training record for enrolment and payment.', { link: { to: '/admin', label: 'Climbs admin' } }),
      brief: step([1, 3], 'Confirm participants and brief the team', 'Climb officers', 'After registration, reconcile the actual party sizes, not just registration rows. If an LGU needs a list, confirm what they need and share only the required fields with the authorized recipient; never send the full internal CSV.', {
        kind: 'manual',
        substeps: [
          ['on-site', 'Review the registration status, submitted documents and pickup choices.'],
          ['manual', 'Follow up on missing requirements and confirm the headcount and transport. Brief participants and assigned officers on the itinerary, gear, assembly time and changes.'],
          ['record', 'Registrations: update status, pickup assignments and any private meeting or resource links. If the published plan changed, update the source climb or event too. Do not publish waivers, emergency details or the internal roster.'],
        ],
      }),
      sheet: step([1, 4], 'Print the field copy', 'Climb officers', 'The internal climb-day sheet is not an LGU manifest.', {
        substeps: [
          ['automated', 'Build the climb-day sheet from the saved climb and registration records when it is opened.'],
          ['on-site', 'Open Print climb-day sheet and check the roster, pickups and ITI. Confirm party sizes and the pending and confirmed headcounts before printing.'],
          ['manual', 'Mark each person present on paper, including guests. The site does not save these check marks.'],
          ['manual', 'Verify the printed headcount, including named guests. Keep the confidential copy with the authorized team.'],
        ],
      }),
    },
    connections: [['scope', 'contacts'], ['scope', 'itinerary'], ['scope', 'budget'], ['contacts', 'record'], ['itinerary', 'record'], ['budget', 'record'], ['record', 'brief', 'After registration'], ['brief', 'sheet']],
  }),
  openClimbs: workflow({
    id: 'open-climbs', title: 'Open Climb lifecycle',
    intro: 'Plan and publish the climb so people can register. Their registrations and payments inform the final field plan. After the climb, prepare two reports in parallel and bring both to ExeCom. Use Climb preparation for the detailed planning checklist, or Training for the separate TCom path.',
    audience: 'Guests, members, climb officers and ExeCom',
    startHere: 'Participants begin at the public climb page; officers begin with a confirmed plan. Follow registration, seat status and payment as separate paths, then bring actual field records into both parts of the post-climb report.',
    steps: {
      plan: step([1, 0], 'Plan the climb', 'Climb officers', 'Set the route, dates, target headcount and team roles before asking people to register.', {
        kind: 'manual',
        detailWorkflow: 'climb-preparation',
        substeps: [
          ['manual', 'Confirm LGU or land-manager requirements, guides, transport and lodging where needed. Prepare the ITI and estimate costs before agreeing on fees.'],
          ['record', 'Record agreed actions in Tasksboard. Admins save reusable contact details in Contacts on the saved climb, not in the public description.'],
        ],
      }),
      publish: step([1, 1], 'Publish climb details and open registration', 'Climb manager', 'The site’s before-opening checklist does not verify bookings or permits.', {
        link: { to: '/admin', label: 'Climbs admin' },
        substeps: [
          ['record', 'In the climb draft, save confirmed dates, route, slots, officers, ITI, pickups, requirements and agreed fees. Use the MMS QR unless the climb has approved payment details of its own. Set status to Open when ready.'],
          ['manual', 'If an interest list exists, use the admin list to contact people privately.'],
          ['record', 'A climb waiting for dates can be saved as Planned: it lists on Upcoming climbs with Dates to follow and takes no sign-ups until it gets dates and is set to Open.'],
          ['automated', 'List eligible dated climbs on the calendar and create a Home announcement on the first eligible listing. The climb page displays the published plan; an announcement is not a direct email.'],
        ],
      }),
      register: step([1, 2], 'Register a party and submit requirements', 'Signed-in member or guest', 'Register from the climb page. Enter contact and emergency information, complete the waiver, and select any family guests or optional services. Eligibility, guest fees, age rules and selected services affect the total. Follow status and submit required documents and payment proof in My climbs.', { link: { to: '/account/climbs', label: 'My climbs' }, detailWorkflow: 'open-climb-registration' }),
      capacity: step([0, 3], 'Review capacity and status', 'Site · climb manager', 'A pending or waitlisted registration is not a confirmed place. Check actual party sizes against available seats.', {
        kind: 'decision',
        detailWorkflow: 'open-climb-registration',
        substeps: [
          ['automated', 'After a pending registration is created, check capacity and waitlist it if the party does not fit.'],
          ['record', 'In Registrations, review requirements, add authorized walk-ins, and record confirmations, waitlist changes, cancellations or rejections. Reflect any reschedule or cancellation in the climb editor.'],
          ['manual', 'If plans change, contact participants and providers. Do not assume a refund policy or amount.'],
        ],
      }),
      exception: step([0, 4], 'Postpone or cancel the climb', 'Climb officers', 'If the plan changes, record the actual status and communicate with participants and providers. A cancelled climb is hidden from public lists; a postponed climb remains upcoming with its new status.', {
        detailWorkflow: 'open-climb-closeout',
        substeps: [
          ['record', 'Update the climb status and any confirmed rescheduled date in the climb editor. The site does not send participant cancellation messages.'],
          ['manual', 'Contact affected participants and providers. Reconcile only the actual expenses and refunds; the displayed refund policy is still a draft.'],
          ['manual', 'Use the post-climb report to confirm with ExeCom what reports and funds handover apply to a postponed or cancelled climb.'],
        ],
      }),
      payment: step([2, 3], 'Verify payments', 'Payment reviewer', 'A submitted receipt is not verified cash. Payment verification and registration status are separate.', {
        detailWorkflow: 'open-climb-registration',
        substeps: [
          ['manual', 'Compare the receipt and amount with receiving-account records and follow up on differences. The site does not check GCash automatically.'],
          ['record', 'Record Verify or Reject on the registration. Keep records of any refunds actually paid.'],
        ],
      }),
      field: step([1, 4], 'Finalize preparation and print the field copy', 'Climb officers', 'Use the current registrations, participant requirements and payment status to finalize the field plan.', {
        substeps: [
          ['manual', 'Confirm headcount including guests, transport and pickups, guide arrangements and any LGU list requirements. Brief participants and assigned officers.'],
          ['record', 'Update pickup and service assignments in Registrations, private links in Pre-climb meetings and resources, and any changed public details in the climb editor.'],
          ['on-site', 'Open Print climb-day sheet. Check the ITI, officers, pickups, water notes and roster before saving a PDF or printing. The Present boxes let you check in each person on paper; the site does not save attendance.'],
          ['manual', 'Confirm guest requirements and party status in Registrations. Keep the sheet private; it is not an LGU manifest.'],
          ['manual', 'Use a separate confidential field log to record everyone actually present, including guests, then carry the actual headcount into the activity report.'],
        ],
      }),
      complete: step([1, 5], 'Run the climb and record actuals', 'Climb officers', 'Keep the original plan separate from what happened in the field.', {
        substeps: [
          ['manual', 'Check attendance at assembly. Note itinerary changes, actual headcount, feedback and costs for the post-climb report.'],
          ['record', 'Set the climb to Completed. Mark confirmed registration-level no-shows in Registrations and record actual costs in Expenses and net funds; the no-show flag is not a full attendance record and does not track each guest. Changing status does not file reports.'],
          ['manual', 'Reconcile the confidential field log for actual attendance, including guests. The site does not store each person’s climb-day attendance yet.'],
        ],
      }),
      report: step([0, 6], 'Prepare the post-climb report', 'Climb officers', 'Document actual attendance, planned versus actual itinerary, feedback and supporting records. The form starts filled from the climb (dates, place, officials, itinerary, roster, attendance ticked for confirmed people); officers untick no-shows and write what happened. This report is required after every completed Open Climb. It starts once the climb is Completed: the site does that at 9 a.m. the day after its last day (unless cancelled, postponed or a draft), or an officer sets it sooner. The site drafts it automatically (plan, officers, contacts, confirmed roster, verified payments, expenses) and pre-fills the post-climb report form; officers add attendance ticks, feedback, photos and the handover, then file.', { kind: 'manual', detailWorkflow: 'open-climb-closeout' }),
      finance: step([2, 6], 'Prepare the financial report', 'Climb officers · finance reviewer', 'Reconcile verified collections, refunds, actual expenses and collected MMS income. Report any shortfall or remaining funds. Expected fees, unverified receipts and unpaid balances are not cash available for handover.', {
        kind: 'manual',
        link: { to: '/finance', label: 'Financial report' },
        detailWorkflow: 'open-climb-closeout',
        substeps: [
          ['automated', 'Show net funds as verified collections less refunds and expenses. Exclude collected MMS income separately when calculating the ExeCom handover.'],
          ['manual', 'Check the site totals against the money and supporting records. Keep planned expenses and actual expenses separate.'],
        ],
      }),
      handoff: step([1, 7], 'Send both reports and hand over funds', 'Climb officers · ExeCom', 'File both reports from the climb’s Post-climb report tab (Submit both reports). Hand over the remaining funds after excluding collected MMS income, and record the amount and handover. Report any shortfall explicitly. Filing is not approval.', { kind: 'manual', detailWorkflow: 'open-climb-closeout' }),
      review: step([1, 8], 'ExeCom reviews the post-climb report', 'ExeCom', 'Review the activity, financial reconciliation and any remaining-funds handover together.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Check that both reports were received and follow up outside the site if either is missing.'],
          ['record', 'On Open Climb closeouts, each filed report waits as Awaiting review; ExeCom approves it or requests corrections, and the outcome is recorded with the reviewer and time.'],
        ],
      }),
    },
    connections: [['plan', 'publish'], ['publish', 'register'], ['register', 'capacity', 'Availability'], ['register', 'payment', 'Receipts'], ['capacity', 'field', 'Confirmed'], ['capacity', 'exception', 'Postponed / cancelled'], ['payment', 'field', 'Payment status'], ['field', 'complete'], ['complete', 'report', 'Activity'], ['complete', 'finance', 'Money'], ['report', 'handoff'], ['finance', 'handoff'], ['handoff', 'review']],
  }),
  training: workflow({
    id: 'training', title: 'Training sessions and climbs',
    intro: 'Follow training from planning and enrolment to delivery, attendance, finances and TCom audit. A calendar training session can include a hike without having its own climb registration. The two paths converge for review, not into one roster.',
    audience: 'BMCM trainees, session officers, climb leads, TCom and ExeCom',
    startHere: 'Trainees can follow BMCM to full membership in the other Training diagram. Officers: choose the calendar-session path for classes and training hikes, or the Training Climb path for a registered field climb.',
    steps: {
      choose: step([1, 0], 'Plan training and choose the record', 'Admin · TCom', 'Use a calendar session for a lecture, briefing, field lesson or training hike tied to a course. Use a standalone Training Climb when the activity itself needs climb registration, waivers, capacity and field operations.', {
        kind: 'decision',
        link: { to: '/training/bmcm', label: 'BMCM course page' },
        substeps: [
          ['manual', 'Agree on course objectives, trainee eligibility, dates, venue or route, officers and the estimated budget. Confirm any additional prerequisites with TCom.'],
          ['record', 'Track responsibilities in Tasksboard. Use a Training record when managing course enrolment, batch-wide or session fees, receipts and actual expenses.'],
        ],
      }),
      event: step([0, 1], 'Create the calendar session', 'Event editor · reviewer', 'Choose Training and the course. Enter the date, place, agenda, training officers, speakers and trainee expectations. Set the BMCM requirement and BMC Proper marker only when applicable; then Publish.', {
        detailWorkflow: 'training-session-delivery',
        substeps: [
          ['manual', 'For a session with a hike, do the applicable contact, logistics and itinerary work in Climb preparation.'],
          ['record', 'In the training event editor, select Hike or climb when applicable. Enter climb officers and the ITI, and the officers’ costs under Expenses. Keep named attendance and private materials in the roster tools.'],
          ['automated', 'Display the published itinerary and officer groups separately from the trainee roster. The course tag feeds the course calendar.'],
        ],
      }),
      climb: step([2, 1], 'Create a Training Climb', 'Admin · authorized Training manager', 'Set the climb type to Training. Start with Climb preparation, then record objectives, dates, officers, route, capacity, ITI, documents and fees. When ready, open registration. It can appear on BMCM and the calendar, not on the Open Climbs list.', { detailWorkflow: 'training-climb-delivery' }),
      roster: step([0, 2], 'Prepare the session roster and materials', 'TCom · trainees', 'Keep course enrolment and payments separate from the session’s trainee list.', {
        substeps: [
          ['manual', 'Confirm who is due to attend and brief them on the agenda, gear and any requirements. For a hike, confirm the applicable route and transport arrangements.'],
          ['record', 'Add trainees with their linked accounts where available. Save private meeting and material links in the session’s trainee editor.'],
          ['automated', 'Limit private materials to trainees on the session roster and authorized editors. A published event alone does not grant access.'],
        ],
      }),
      eligibility: step([2, 2], 'Eligible to self-register?', 'Registrant', 'The Training Climb form checks for an MMS member account; admins have an exception. A guest with sign-in alone cannot self-register. Confirm other prerequisites with TCom rather than assuming the site enforces them.', { kind: 'decision' }),
      session: step([0, 3], 'Run the session and record attendance', 'Training officers', 'Compare delivery with the published agenda or planned ITI; a hike still uses the session roster.', {
        substeps: [
          ['manual', 'Check who attended, what exercises were completed and any itinerary changes or follow-up needs.'],
          ['record', 'Update session attendance on the trainee list. If the published plan changed before the event, correct the source calendar entry; keep actual field notes separate.'],
        ],
      }),
      resolve: step([1, 3], 'Resolve account or eligibility', 'Registrant · admin', 'If the account type is wrong, ask an admin to correct it before trying again. An officer handling enrolment must confirm eligibility and use the authorized workflow.'),
      enrol: step([2, 3], 'Enrol and check requirements', 'Trainee · Training manager', 'Use the climb registration flow and review the waiver, required documents and payment proof. Pending and waitlisted places are not confirmed. Payment and actual costs belong to this Training Climb’s record.'),
      run: step([2, 4], 'Prepare the field copy and run the climb', 'Training · climb officers', 'Use the climb roster rather than creating a second event roster to stand in for registration.', {
        substeps: [
          ['manual', 'Confirm participants, transport, pickups, gear and the ITI. Brief participants and take the confidential climb-day sheet offline. Check actual attendance in the field.'],
          ['record', 'Reflect changed climb details or pickups on the relevant record. After the climb, set Completed and record no-shows. BMCM training climb attendance can appear in the trainee tracker.'],
        ],
      }),
      evidence: step([1, 5], 'Gather training evidence', 'Training officers', 'Bring together objectives, actual attendance, planned versus actual activities, field notes and supporting records. Collect evidence for TCom’s review and review the money separately.', { kind: 'manual' }),
      progress: step([0, 6], 'Review trainee progress', 'Training team', 'Use the trainee tracker to review BMCM attendance and required sessions before assigning an oath-taking event. This is separate from payment verification and is not automated eligibility approval.', { link: { to: '/training/trainees', label: 'Trainee tracker' }, detailWorkflow: 'bmcm-progress' }),
      money: step([2, 6], 'Reconcile training fees and expenses', 'Admin · TCom', 'A calendar session uses its linked Training record for enrolment, receipts and actual costs. A standalone Training Climb uses its own record. Do not double-charge an event fee or treat an estimate as actual spending.', {
        link: { to: '/finance', label: 'Financial report' },
        detailWorkflow: 'money',
        substeps: [
          ['manual', 'Check receipts against receiving-account records and reconcile verified collections with refunds and actual costs.'],
          ['record', 'Record verification and actual expenses in the Training record. Match the session title to its fee and expense tags; leave course-wide fees untagged.'],
          ['automated', 'Finance shows selected session fees and tagged costs. It does not split a lump-sum payment between sessions automatically.'],
        ],
      }),
      audit: step([1, 7], 'TCom audits the training', 'TCom', 'Review the session or Training Climb’s objectives, delivery, attendance, safety and costs; record agreed follow-up in Tasksboard. This is not the Open Climb two-report process.', {
        kind: 'manual',
        detailWorkflow: 'committee-task-lifecycle',
        substeps: [
          ['planned', 'Recording formal audit outcomes in the site is planned, not a current feature.'],
        ],
      }),
      oversight: step([1, 8], 'ExeCom reviews the program overall', 'ExeCom', 'Use TCom’s detailed findings to review overall training, finances and the wider MMS program. This does not replace the individual audit by TCom.', { kind: 'manual' }),
    },
    connections: [['choose', 'event', 'Calendar session'], ['choose', 'climb', 'Climb registration'], ['event', 'roster'], ['roster', 'session'], ['climb', 'eligibility'], ['eligibility', 'resolve', 'No'], ['eligibility', 'enrol', 'Yes'], ['enrol', 'run'], ['session', 'evidence'], ['run', 'evidence'], ['evidence', 'progress', 'Attendance'], ['evidence', 'money', 'Money'], ['progress', 'audit'], ['money', 'audit'], ['audit', 'oversight', 'Program findings']],
  }),
  money: workflow({
    id: 'money', title: 'Fees and expenses',
    intro: 'A fee schedule is what participants may owe. Receipts, verified cash, refunds and actual expenses each tell a different part of the story.',
    audience: 'Participants, payment reviewers and finance officers',
    startHere: 'Participants start with the fee instructions on the specific climb, Training record or merch item. Reviewers verify proof against the receiving account; finance reconciles actual money and costs.',
    steps: {
      fees: step([1, 0], 'Enter the fee schedule', 'Climb or Training manager', 'Base fee lines on the estimates and agreed charges from Climb preparation. Indicate required, optional or guest-only lines and use TBA for unknown amounts. Apply participant choices, shared service splits and self-paid items. On Training records, leave the session tag blank for batch-wide items.'),
      proof: step([1, 1], 'Submit proof of payment', 'Registrant', 'Pay through the displayed payment instructions and submit proof in My climbs. Submission is not verification. The climb’s QR takes precedence when supplied; otherwise use the approved site-wide MMS QR.', { link: { to: '/account/climbs', label: 'Pay and view receipts' } }),
      review: step([1, 2], 'Does the proof match?', 'Payment reviewer', 'The site does not check GCash automatically.', {
        kind: 'decision',
        substeps: [
          ['manual', 'Compare the receipt and amount with receiving-account records and follow up on mismatches.'],
          ['record', 'Registrations: record Verify or Reject on the submitted proof. Record any money returned as a refund. Expenses and net funds: log actual costs, using the matching session tag for Training when applicable.'],
          ['automated', 'The climb’s Money check flags overpaid registrants and stored payment statuses that disagree with the payments; All registrations can filter both.'],
          ['automated', 'Use verified collections, recorded refunds and expenses to calculate net funds. A submitted receipt alone is not verified cash.'],
        ],
      }),
      correction: step([0, 3], 'Correct and resubmit', 'Registrant · reviewer', 'Recheck the amount, payment information and applicable document requirements. Keep submitted, rejected and verified payments distinct.'),
      cash: step([1, 3], 'Verified cash and refunds', 'Officer · treasurer', 'Verified entries count as collections. Record refunds separately and reconcile them with actual money returned. Keep donations distinct from operating income. A submitted receipt or an outstanding balance is not cash.'),
      expense: step([2, 3], 'Record actual expenses', 'Climb or Training manager', 'Log actual costs such as permits, guides and transport with clear descriptions and amounts. Use a matching session tag on Training costs when applicable. Expenses are costs paid by MMS, not a copy of the fee schedule. BOT, ExeCom and TCom see the breakdown on the event’s own page; it is edited there, or in Edit climb and Edit event.'),
      report: step([1, 4], 'Review Finance and reconcile', 'Authorized finance users', 'Compare expected fees, receipts in review, verified collections, refunds, expenses and net. Net is verified collections less recorded refunds and expenses. Training session lines show selected fee amounts and expenses; one payment is not allocated across sessions automatically. Per climb, Collection by fee splits verified money across fee lines by price; the Treasurer summary totals every climb.', { link: { to: '/finance', label: 'Financial report' } }),
    },
    connections: [['fees', 'proof'], ['proof', 'review'], ['review', 'correction', 'No'], ['correction', 'proof', 'Retry'], ['review', 'cash', 'Yes'], ['fees', 'expense', 'Actual costs'], ['cash', 'report'], ['expense', 'report']],
  }),
  reports: workflow({
    id: 'reports', title: 'Reports and audits',
    intro: 'Every completed Open Climb requires a post-climb report and a financial report. Remaining funds are handed over to ExeCom. ExeCom oversees all programs, overall training, finances and events; TCom does the detailed training audit. The in-site post-climb report is implemented locally but not released; use the agreed off-site process.',
    audience: 'Climb officers, TCom and ExeCom reviewers',
    startHere: 'After a completed Open Climb, follow the post-climb report (two parts). For training, follow TCom’s detailed audit and ExeCom’s separate program-level oversight.',
    steps: {
      end: step([1, 0], 'Gather activity records', 'Activity officers', 'Reconcile money against verified receipts before preparing a report.', {
        substeps: [
          ['manual', 'Check the actual field roster, collect feedback and reconcile what was received, spent and returned. Keep the actual itinerary and handover evidence with the reports.'],
          ['record', 'For a climb, set Completed, flag registration no-shows and record actual expenses and refunds. For a training session, update its trainee attendance and record costs on the linked Training record.'],
          ['record', 'File both parts from the climb’s Post-climb report tab; the filed version keeps the handover details.'],
        ],
      }),
      warn: step([0, 1], 'Flag missing reports', 'Open Climb officers', 'A saved draft is still unfiled. Open Climb closeouts counts reports not filed and overdue, and the site reminds the assigned officers.', {
        substeps: [
          ['manual', 'Check that both reports reached ExeCom and follow up if either is missing.'],
          ['automated', 'Each day at 9 a.m., an overdue report sends one notice a week to its assigned officers and admins. Upcoming, postponed and cancelled climbs are skipped.'],
        ],
      }),
      activity: step([0, 2], 'Prepare the post-climb report', 'Open Climb officers', 'Summarize actual attendance, what happened versus the planned itinerary, feedback and supporting records. The site drafts it from the climb’s records; officers complete it on the Post-climb report tab.'),
      money: step([1, 2], 'Reconcile and hand over funds', 'Open Climb officers · ExeCom', 'In the financial report, list verified collections, refunds, actual expenses and collected MMS income separately. Hand over only the remainder after all three deductions and report any shortfall. Outstanding fees and unverified payments are not cash to hand over.', { kind: 'manual' }),
      training: step([2, 2], 'Gather training evidence', 'Training team', 'Bring together objectives, attendance, field notes and actual session costs. A training calendar session with a hike is still training, not an Open Climb.', { kind: 'manual' }),
      file: step([0, 3], 'File both Open Climb reports on site', 'Assigned officers', 'Submit both reports stores a filed version with the handover details. Filing clears the overdue count and stops reminders. Filing is not committee approval.'),
      execom: step([0, 4], 'Open Climb review', 'ExeCom', 'ExeCom reviews Open Climbs. Officers give ExeCom both reports to review actual operations, financial reconciliation and any remaining funds handed over.', { kind: 'manual' }),
      tcom: step([2, 4], 'Detailed training audit', 'TCom', 'TCom reviews trainings and Training Climbs, including calendar training sessions with a hike. Its detailed review covers objectives, attendance, safety and session costs; it informs ExeCom’s overall training review.', { kind: 'manual' }),
      overall: step([1, 5], 'Society-wide oversight', 'ExeCom', 'ExeCom reviews all MMS programs, overall training, finances and events. It considers training findings from TCom at the program level, without replacing TCom’s detailed audit or expanding anyone’s site permissions.', { kind: 'manual' }),
      outcome: step([1, 6], 'Keep a review history', 'Responsible committee', 'The review outcome (approved or corrections requested) is stored privately with reviewer and time. Filing deadlines and how corrections are handled still need ExeCom agreement.'),
    },
    connections: [['end', 'warn', 'If missing'], ['warn', 'activity', 'Activity report missing'], ['warn', 'money', 'Financial report or handover missing'], ['end', 'activity', 'Open Climb'], ['end', 'money', 'Open Climb'], ['activity', 'execom'], ['money', 'execom'], ['activity', 'file'], ['money', 'file'], ['end', 'training', 'Training'], ['training', 'tcom'], ['execom', 'overall'], ['tcom', 'overall'], ['overall', 'outcome']],
  }),
  operations: workflow({
    id: 'operations', title: 'Site operations',
    intro: 'How the committees and admin team maintain the rest of the site: people, publishing, community events, tasks and oversight.',
    audience: 'Officers, contributors and admins',
    startHere: 'Choose the specific operational job you need: accounts, committee actions, public publishing, a community activity, finance or site review.',
    steps: {
      access: step([1, 0], 'Accounts, membership and roles', 'Admin', 'Verify membership and assign account roles and committee groups under User accounts. Maintain leadership terms and committee head links. Public leadership profiles do not expose account contact or health records.', { link: { to: '/admin/users', label: 'User accounts' } }),
      plan: step([1, 1], 'Plan with committees', 'Officers', 'Use the Committee discussions workflow to see how meetings and Chats lead to assigned work on Tasksboard. Use Gear to record owned quantity, holders and returns.', { link: { to: '/admin/tasks', label: 'Tasksboard' }, detailWorkflow: 'committee-discussions' }),
      publish: step([0, 2], 'Draft and publish content', 'Contributor · reviewer', 'BOT, ExeCom, TCom and admins publish page and calendar edits for the pages they own; admins maintain announcements, FAQs, glossary, surveys, media and settings.', { link: { to: '/admin/site-content', label: 'Site content' }, detailWorkflow: 'publishing' }),
      run: step([1, 2], 'Run community activities', 'Organizers', 'Use the calendar to publish association activities such as outreach, volunteer or sporting events. A climb donation drive can track pledges and collections. Sportfest has a separate scoreboard.', { link: { to: '/activities/sportfest', label: 'Sportfest' }, detailWorkflow: 'calendar' }),
      money: step([2, 2], 'Manage orders and funds', 'Merch managers · finance users', 'Verify merchandise proofs and maintain order status. Review merch, climb and training figures under Finance; do not combine them with donations as though they were the same money.', { link: { to: '/finance', label: 'Financial report' }, detailWorkflow: 'merchandise' }),
      check: step([1, 3], 'Review activity and issues', 'Admin · officers', 'Use the Audit log for recorded changes (filter by what an entry is about; a climb’s own history is on its admin page), Insights for site signals, and the Site map for missing or sample content. Collect feedback and publish suitable reviews or release notes with the applicable approval.', { link: { to: '/admin/audit', label: 'Audit log' } }),
    },
    connections: [['access', 'plan'], ['plan', 'publish'], ['plan', 'run'], ['plan', 'money'], ['publish', 'check'], ['run', 'check'], ['money', 'check']],
  }),
};

// officer: a topic for running the site; members see those after Show officer topics.
export const siteWorkflowSections = [
  { title: 'Start here', officer: false, diagrams: [diagrams.overview, diagrams.accounts, supportingDiagrams.membership] },
  { title: 'Calendar & publishing', officer: true, diagrams: [diagrams.calendar, supportingDiagrams.publishing] },
  { title: 'Climbs', officer: false, diagrams: [diagrams.openClimbs, diagrams.preparation] },
  { title: 'Training', officer: false, diagrams: [supportingDiagrams.bmcm, diagrams.training] },
  { title: 'Finance & reports', officer: true, diagrams: [diagrams.money, diagrams.reports, supportingDiagrams.merchandise] },
  { title: 'Operations', officer: true, diagrams: [diagrams.operations, supportingDiagrams.committee, supportingDiagrams.releases] },
] satisfies { title: string; officer: boolean; diagrams: [SiteWorkflow, ...SiteWorkflow[]] }[];

export const siteWorkflowCatalog = new Map(
  [...Object.values(diagrams), ...Object.values(supportingDiagrams)].map((item) => [item.id, item] as const),
);

export function getSiteWorkflow(id: string): SiteWorkflow {
  const found = siteWorkflowCatalog.get(id);
  if (!found) throw new Error(`Unknown site workflow: ${id}`);
  return found;
}
