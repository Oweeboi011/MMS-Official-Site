// Per-step specifics for the site workflow: where to go, what to fill in, who to ask. Keyed "workflowId/stepId".
// Field names match the site's own labels; people are named by role, never by name.
import type { WorkflowStep } from './workflowModel';

export interface StepGuide {
  where?: string;
  data?: readonly string[];
  ask?: string;
}

const CLIMB_OFFICERS = 'The climb’s officers, listed on the climb page (Climb officers). For general questions, use Join MMS → Ask about membership.';
const ADMINS = 'An admin: Workspace → People → Accounts and roles shows who has the Admin role.';
const PAY_STEPS = [
  'Scan the QR shown (the MMS QR, or the climb’s own GCash when the climb lists one) with GCash, Maya or any bank app that reads QR Ph.',
  'Amount paid (₱): what you actually sent.',
  'Receipt (photo or PDF): a screenshot of the confirmation.',
  'Medical certificate: only when the climb asks for it.',
  'Note (optional): reference number or who the payment covers.',
];

const GUIDES: Record<string, StepGuide> = {
  'open-climb-registration/start': { where: 'Climbs & Events → Open Climbs/Hikes → choose a climb → Register.', ask: CLIMB_OFFICERS },
  'open-climb-registration/signIn': { where: 'My account → Sign in (Google, or email and password; Forgot password on the same page).', data: ['Email and password, or a Google account.'], ask: ADMINS },
  'open-climb-registration/form': {
    where: 'The climb page → Register (Profile details fill in automatically).',
    data: ['Name, Mobile', 'Emergency contact, Emergency mobile, Relationship', 'Medical conditions (blank if none)', 'Participant type (member or guest) and Services they take', 'Guests you bring, if any', 'The waiver agreement'],
    ask: CLIMB_OFFICERS,
  },
  'open-climb-registration/payment': { where: 'My climbs → the climb’s card → Pay.', data: PAY_STEPS, ask: CLIMB_OFFICERS },
  'open-climb-registration/correction': { where: 'My climbs → the climb’s card: read the officer’s note, then Pay again.', data: ['A clearer or corrected receipt, or the missing amount, as the note asks.'], ask: CLIMB_OFFICERS },
  'open-climb-registration/paid': { where: 'Admin climb page → Registrations → the person → Payments.', data: ['Verify the receipt against the money received, or reject it with a reason the registrant can act on.'], ask: 'The climb’s other officers; money questions go to the Treasurer.' },
  'open-climb-registration/walkIn': {
    where: 'Admin climb page → Registrations → Register a member or guest.',
    data: ['Site account (or No account for a walk-in; link it later)', 'Name, Email, Mobile', 'Joining as, Status', 'Cash received (₱, optional), Notes'],
    ask: CLIMB_OFFICERS,
  },
  'open-climbs/plan': { where: 'Workspace → Climbs → New climb (save as Draft).', data: ['Climb name, Location, Type, Status (Draft, or Planned while dates are unknown)', 'Start date, End date, Slots', 'Climb officers', 'Days and activities (ITI), Things to bring, Transport pickup points', 'Fees (each with Amount, Guest fee, optional flags)'], ask: ADMINS },
  'open-climbs/publish': { where: 'Workspace → Climbs → the climb → Edit climb.', data: ['Confirmed dates, route and Mountains on this climb', 'Required documents (registration form, medical certificate, permit, waiver)', 'Payment: MMS QR by default, or Own GCash account name, GCash number and QR Ph code', 'Status → Open when ready'], ask: ADMINS },
  'open-climbs/payment': { where: 'Admin climb page → Registrations → Record payment / Record refund.', data: ['Record payment: Amount received (₱), Note (cash at the jump-off, bank ref…), Verified', 'Record refund: Refund amount (₱), Note'], ask: 'The Treasurer for money questions; the climb’s officers for who paid what.' },
  'open-climbs/field': { where: 'Admin climb page → Print climb-day sheet.', data: ['Tick attendance on paper; later mark no-shows on the registrations.'], ask: CLIMB_OFFICERS },
  'open-climbs/complete': { where: 'Automatic at 9 a.m. the day after the last day; or Edit climb → Status → Completed.', data: ['No-shows on each registration', 'Actual expenses and refunds'], ask: CLIMB_OFFICERS },
  'open-climbs/report': { where: 'Admin climb page → Post-climb report tab (drafted from the climb’s records).', data: ['Attendance ticks', 'Planned versus actual itinerary', 'Feedback and photos', 'Handover amount'], ask: 'ExeCom, who reviews the report.' },
  'open-climbs/handoff': { where: 'Post-climb report tab → Submit both reports to ExeCom.', data: ['Remaining funds handed over and to whom', 'Any shortfall, stated plainly'], ask: 'ExeCom; the Treasurer for the handover.' },
  'money/proof': { where: 'My climbs (climbs) or My orders (merch) → Pay.', data: PAY_STEPS, ask: CLIMB_OFFICERS },
  'money/cash': { where: 'Admin climb page → Registrations → Record payment.', data: ['Amount received (₱)', 'Note: where and when it was received', 'Verified (untick to leave it for review)'], ask: 'The Treasurer.' },
  'bmcm-progress/batch': { where: 'Training → Trainee tracker → Batch.', ask: 'TCom.' },
  'bmcm-progress/attended': { where: 'The session’s event page → Trainees, or the Trainee tracker.', data: ['Tick each trainee, officer and speaker who actually attended (officers and speakers: on the event page).'], ask: 'The session’s training officer, then TCom.' },
  'bmcm-progress/induction': { where: 'Trainee tracker → Induction and oath.', data: ['Add a person: Name, Batch → Add as ready for induction', 'After the hike: Inducted, and where/when (e.g. “Mt. G2, 2–4 May 2026”)'], ask: 'TCom confirms who qualifies.' },
  'bmcm-progress/oath': { where: 'Trainee tracker → Induction and oath → Oath (enabled once Inducted).', data: ['Oath event (an upcoming oath, induction or anniversary event)', 'Taken, only after the ceremony'], ask: 'TCom.' },
  'bmcm-progress/member': { where: 'Workspace → People → Accounts and roles → the person → Membership.', data: ['Account type → Member', 'Membership stage → Full-fledged member', 'Batch and Membership number, once MMS confirms them'], ask: ADMINS },
  'account-setup/profile': { where: 'My account → Profile.', data: ['Full name, Mobile (needed to register)', 'Emergency contact: name, mobile, relationship (needed to register)', 'Nickname, photo and the rest are optional'], ask: ADMINS },
  'membership/ask': { where: 'Join MMS → Ask about membership.', data: ['Name, Email, Mobile (optional)', 'About (what you’re asking about), Message'], ask: 'Admins read inquiries in Site content → Inquiries and reply by email.' },
  'merchandise/order': { where: 'Activities → Merch → the item → Place order.', data: ['Size and quantity', 'Mobile (filled from Profile)'], ask: ADMINS },
  'merchandise/payment': { where: 'My orders → the order → Pay.', data: PAY_STEPS.filter((s) => !s.startsWith('Medical')), ask: ADMINS },
  'accounts/signIn': { where: 'My account → Sign in.', data: ['Email and password, or a Google account.'], ask: ADMINS },
  'accounts/profile': { where: 'My account → Profile.', data: ['Full name, Mobile', 'Emergency contact: name, mobile, relationship'], ask: ADMINS },
  'accounts/member': { where: 'Workspace → People → Accounts and roles → the person.', data: ['Account type, Membership stage', 'Batch, Membership number (only when MMS confirms them; the number’s prefix is not the batch)'], ask: ADMINS },
  'accounts/staff': { where: 'Workspace → People → Committees.', data: ['Find by name → Add to BOT / ExeCom / TCom', 'Remove when someone leaves the committee'], ask: ADMINS },
  'membership/join': { where: 'Join MMS (top menu).', ask: 'Join MMS → Ask about membership; admins reply by email.' },
  'membership/record': { where: 'Workspace → People → Accounts and roles → the person → Membership.', data: ['Membership stage, Batch, Membership number'], ask: ADMINS },
  'calendar/event': { where: 'Activities → Calendar of Activities → + Add event (or Workspace → Content → Page content → New entry).', data: ['Title, type, dates, place', 'Poster and details', 'Training events: course, speakers, what to bring, expectations'], ask: 'A reviewer or admin publishes it; ask them if it stays in review.' },
  'publishing/draft': { where: 'Workspace → Content → Page content → New entry.', data: ['The page, then its fields; Publish'], ask: 'BOT, ExeCom or an admin.' },
  'committee-discussions/assign': { where: 'Workspace → Tasks → New task.', data: ['Title, Committee (required)', 'Owner, Status, Start, Due, Priority, Repeat', 'Related climb or link, Notes, Checklist'], ask: 'The committee’s head.' },
  'committee-task-lifecycle/action': { where: 'Workspace → Tasks → New task (or quick add on the board).', data: ['Title, Committee (required)', 'Owner and Due date'], ask: 'The committee’s head.' },
  'committee-task-lifecycle/work': { where: 'Workspace → Tasks → the card.', data: ['Status as work moves', 'Checklist ticks, comments'], ask: 'The task owner, then the committee’s head.' },
  'merchandise/review': { where: 'Workspace → Content → Site content → Merch → the item → Orders, sizes, CSV → Show: Receipts to check.', data: ['Verify the receipt, or reject it with a reason'], ask: 'The Treasurer.' },
  'merchandise/fulfil': { where: 'Site content → Merch → the item → Orders, sizes, CSV → Show: Paid, not claimed.', data: ['Mark claimed when the buyer picks it up'], ask: ADMINS },
  'money/review': { where: 'Admin climb page → Registrations → Payments (All registrations → Payment: Awaiting review for every climb).', data: ['Verify or reject each receipt, with a reason when rejecting'], ask: 'The Treasurer.' },
  'money/correction': { where: 'My climbs → the climb’s card: read the note, then Pay again.', data: ['The corrected receipt or amount'], ask: CLIMB_OFFICERS },
  'money/expense': { where: 'Climb or event page → Expenses → Edit expenses (also in Edit climb, Edit event and Admin climb page → Money).', data: ['Cost (permit, guide, van…)', 'Spent (₱) and/or Budget (₱, planned)', 'Training session (trainings only)', 'Note'], ask: 'The Treasurer.' },
  'bmcm-enrollment/account': { where: 'My account → Sign in, then Profile.', data: ['Full name, Mobile, emergency contact'], ask: 'TCom.' },
  'training-climb-delivery/payment': { where: 'My climbs → the training climb’s card → Pay.', data: PAY_STEPS, ask: 'TCom or the climb’s officers.' },
  'open-climb-closeout/status': { where: 'Automatic at 9 a.m. the day after; or Edit climb → Status.', data: ['Completed, Cancelled or Postponed'], ask: CLIMB_OFFICERS },
  'open-climb-closeout/activity': { where: 'Admin climb page → Post-climb report tab.', data: ['Attendance ticks, planned versus actual itinerary, feedback, photos'], ask: 'ExeCom.' },
  'open-climb-closeout/finance': { where: 'Admin climb page → Post-climb report tab (money part) and Money → Expenses.', data: ['Actual expenses and refunds', 'MMS income kept apart'], ask: 'The Treasurer.' },
  'open-climb-closeout/handover': { where: 'Post-climb report tab → Submit both reports to ExeCom.', data: ['Amount handed over, to whom, any shortfall'], ask: 'The Treasurer and ExeCom.' },
  'reports/file': { where: 'Admin climb page → Post-climb report tab → Submit both reports to ExeCom.', data: ['Both parts complete, with the handover'], ask: 'ExeCom.' },
  'accounts/self': { where: 'My account → My climbs, My orders, Activities, What’s new.', data: ['Nothing to enter here except payments, documents and cancellations on My climbs.'] },
  'membership/climb': { where: 'Climbs & Events → Open Climbs/Hikes → a climb → Register; then My climbs.', data: ['Profile: Full name, Mobile, emergency contact', 'Registration form, then payment and receipt in My climbs'] },
  'membership/training': { where: 'Training → BMCM.', data: ['Follow the BMCM steps; TCom records attendance, induction and oath.'] },
  'calendar/climb': { where: 'Workspace → Climbs → the climb → Edit climb.', data: ['Title, dates, poster and status (the calendar copies them)'] },
  'calendar/sample': { where: 'Activities → Calendar of Activities → the sample event → Edit event (or Workspace → Content → Page content → Publish the planned calendar events).', data: ['Confirmed title, dates and place before publishing'] },
  'calendar/climbPage': { where: 'Activities → Calendar of Activities → the climb → its climb page.', data: ['Nothing to enter: this is a page to read.'] },
  'calendar/eventPage': { where: 'Activities → Calendar of Activities → the event → View event page.', data: ['Nothing to enter: this is a page to read.'] },
  'publishing/publish': { where: 'Workspace → Content → Page content → the entry → Publish, then open the public page.', data: ['Check the page shows what you expect'] },
  'publishing/announce': { where: 'Workspace → Content → Site content → Announcements → New (release notes: Workspace → Climbs → Overview → Release notes).', data: ['Title, Summary, Category, Link on this site (optional)'] },
  'training/climb': { where: 'Workspace → Climbs → New climb → Type: Training.', data: ['Objectives (What trainees will do, What is expected of trainees)', 'Dates, Climb officers, route, Slots, Days and activities', 'Required documents and Fees (Trainees only / Speakers pay / Sponsored for flags)'] },
  'training/resolve': { where: 'Workspace → People → Accounts and roles → the person (admins).', data: ['Account type → Member when MMS confirms it'] },
  'training/enrol': { where: 'The training climb page → Register; then My climbs.', data: ['Registration form and waiver', 'Required documents', 'Payment receipt (My climbs → Pay)'] },
  'money/fees': { where: 'Workspace → Climbs → the climb → Edit climb → Fees.', data: ['Fee, Amount (₱ or TBA), Note', 'Optional, Guest fee, Shared unit, Guests free up to age', 'Climbing fee (med cert), Trainees only, Speakers pay, MMS income', 'Trainings: Sponsored for (trainees, speakers, TCom, ExeCom), Sponsored by'] },
  'reports/activity': { where: 'Admin climb page → Post-climb report tab.', data: ['Attendance ticks, planned versus actual itinerary, feedback, photos'] },
  'reports/outcome': { where: 'Workspace → Climbs → Post-climb reports → the report.', data: ['Approve, or Request corrections with what to fix'] },
  'merchandise/correct': { where: 'My orders → the order: read the reason, then Pay again.', data: ['The corrected receipt or amount'] },
  'releases/change': { where: 'A feature branch → pull request to development (Deployment guide).', data: ['Tests and npm run check green', 'Docs and the site workflow updated'] },
  'releases/preview': { where: 'The preview site, after the merge to development.', data: ['Check the changed pages; writes are off on preview'] },
  'releases/promote': { where: 'GitHub → the release pull request (development → main).', data: ['Required checks green, then a human review'] },
  'releases/approve': { where: 'GitHub Actions → Continuous Delivery → approve production; then the live site.', data: ['Check the changed pages and signed-in journeys', 'Rules or functions: deploy them separately'] },
  'bmcm-progress/requirements': { where: 'Trainee tracker → What S1–S14 mean (★ = required); set Required on a session in the calendar editor.', data: ['Mark each session that is Required to graduate'] },
  'training-session-delivery/resolve': { where: 'The event page → Trainees (session officer).', data: ['Add or correct the trainee on the event’s participant list'] },
  'training-session-delivery/attendance': { where: 'The event page → Trainees, or Training → Trainee tracker.', data: ['Report a wrong tick to the session officer; they correct the roster'] },
  'training-session-delivery/audit': { where: 'Off site, through TCom; Workspace → Tasks for follow-ups.', data: ['Attendance, safety notes and session costs'] },
  'training-climb-delivery/audit': { where: 'Off site, through TCom; Workspace → Tasks for follow-ups.', data: ['Objectives, attendance, safety notes and costs'] },
  'committee-task-lifecycle/verify': { where: 'Workspace → Tasks → the task.', data: ['Status → Done when the evidence is there, or add a follow-up task'] },
};

// Steps without a hand-written guide get one from their role, link and kind.
const ASK_BY_ROLE: readonly (readonly [RegExp, string])[] = [
  [/privacy/i, 'The data protection officer (DPO).'],
  [/developer|release|maintainer|owner ·|^owner/i, 'The site owner and maintainers (see the Deployment guide).'],
  [/tcom|trainee|training|applicant/i, 'TCom.'],
  [/finance|treasurer|merch/i, 'The Treasurer.'],
  [/execom|responsible committee/i, 'ExeCom.'],
  [/committee|task owner/i, 'The committee’s head.'],
  [/climb|participant|registrant|logistics|activity|organizer/i, CLIMB_OFFICERS],
  [/editor|reviewer|contributor|content/i, 'A reviewer or admin.'],
  [/visitor|guest|member|buyer|account/i, 'Join MMS → Ask about membership; admins reply by email.'],
];

function derived(step: WorkflowStep): StepGuide {
  const ask = ASK_BY_ROLE.find(([re]) => re.test(step.actor))?.[1] ?? ADMINS;
  const modes = new Set(step.substeps?.map(([m]) => m));
  let data: string[] | undefined;
  if (step.kind === 'automated') data = ['Nothing to enter: the site does this step.'];
  else if (step.kind === 'planned') data = ['Not live yet: follow the manual route the step describes.'];
  else if (modes.has('record') || modes.has('on-site')) data = ['The Manual in the site and Reflect on the site items above list what to enter.'];
  else if (step.kind === 'decision') data = ['Decide here; the arrows show each outcome and where it goes next.'];
  else if (step.kind === 'manual' || modes.has('manual')) data = ['Nothing in the site: do it off site and keep the records the step names.'];
  return { where: step.link ? `${step.link.label} (${step.link.to})` : undefined, data, ask };
}

export const stepGuide = (workflowId: string, stepId: string, step?: WorkflowStep): StepGuide | undefined => {
  const own = GUIDES[`${workflowId}/${stepId}`];
  if (!step) return own;
  const auto = derived(step);
  return { where: own?.where ?? auto.where, data: own?.data ?? auto.data, ask: own?.ask ?? auto.ask };
};
export const guideKeys = (): string[] => Object.keys(GUIDES);
