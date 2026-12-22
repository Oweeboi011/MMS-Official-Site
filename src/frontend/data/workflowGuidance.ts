// Per-step specifics for the site workflow: where to go, what to fill in, who to ask. Keyed "workflowId/stepId".
// Field names match the site's own labels; people are named by role, never by name.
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
  'bmcm-progress/attended': { where: 'The session’s event page → Trainees, or the Trainee tracker.', data: ['Tick each trainee who actually attended.'], ask: 'The session’s training officer, then TCom.' },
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
  'publishing/draft': { where: 'Workspace → Content → Page content → New entry.', data: ['The page, then its fields; Submit for review'], ask: 'A reviewer or admin.' },
  'committee-discussions/assign': { where: 'Workspace → Tasks → New task.', data: ['Title, Committee (required)', 'Owner, Status, Start, Due, Priority, Repeat', 'Related climb or link, Notes, Checklist'], ask: 'The committee’s head.' },
  'committee-task-lifecycle/action': { where: 'Workspace → Tasks → New task (or quick add on the board).', data: ['Title, Committee (required)', 'Owner and Due date'], ask: 'The committee’s head.' },
  'committee-task-lifecycle/work': { where: 'Workspace → Tasks → the card.', data: ['Status as work moves', 'Checklist ticks, comments'], ask: 'The task owner, then the committee’s head.' },
  'merchandise/review': { where: 'Workspace → Content → Site content → Merch → the item → Orders, sizes, CSV → Show: Receipts to check.', data: ['Verify the receipt, or reject it with a reason'], ask: 'The Treasurer.' },
  'merchandise/fulfil': { where: 'Site content → Merch → the item → Orders, sizes, CSV → Show: Paid, not claimed.', data: ['Mark claimed when the buyer picks it up'], ask: ADMINS },
  'money/review': { where: 'Admin climb page → Registrations → Payments (All registrations → Payment: Awaiting review for every climb).', data: ['Verify or reject each receipt, with a reason when rejecting'], ask: 'The Treasurer.' },
  'money/correction': { where: 'My climbs → the climb’s card: read the note, then Pay again.', data: ['The corrected receipt or amount'], ask: CLIMB_OFFICERS },
  'money/expense': { where: 'Admin climb page → Money → Expenses.', data: ['Cost (permit, guide, van…)', 'Spent (₱) and/or Budget (₱, planned)', 'Training session (trainings only)'], ask: 'The Treasurer.' },
  'bmcm-enrollment/account': { where: 'My account → Sign in, then Profile.', data: ['Full name, Mobile, emergency contact'], ask: 'TCom.' },
  'training-climb-delivery/payment': { where: 'My climbs → the training climb’s card → Pay.', data: PAY_STEPS, ask: 'TCom or the climb’s officers.' },
  'open-climb-closeout/status': { where: 'Automatic at 9 a.m. the day after; or Edit climb → Status.', data: ['Completed, Cancelled or Postponed'], ask: CLIMB_OFFICERS },
  'open-climb-closeout/activity': { where: 'Admin climb page → Post-climb report tab.', data: ['Attendance ticks, planned versus actual itinerary, feedback, photos'], ask: 'ExeCom.' },
  'open-climb-closeout/finance': { where: 'Admin climb page → Post-climb report tab (money part) and Money → Expenses.', data: ['Actual expenses and refunds', 'MMS income kept apart'], ask: 'The Treasurer.' },
  'open-climb-closeout/handover': { where: 'Post-climb report tab → Submit both reports to ExeCom.', data: ['Amount handed over, to whom, any shortfall'], ask: 'The Treasurer and ExeCom.' },
  'reports/file': { where: 'Admin climb page → Post-climb report tab → Submit both reports to ExeCom.', data: ['Both parts complete, with the handover'], ask: 'ExeCom.' },
};

export const stepGuide = (workflowId: string, stepId: string): StepGuide | undefined => GUIDES[`${workflowId}/${stepId}`];
export const guideKeys = (): string[] => Object.keys(GUIDES);
