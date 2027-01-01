import { step, workflow } from './workflowModel';

export const supportingDiagrams = {
  bmcm: workflow({
    id: 'bmcm-membership', title: 'BMCM to full membership',
    intro: 'Follow one trainee from batch registration to full MMS membership. For officer workflows such as session setup, field preparation, finances and reviews, choose Training sessions and climbs.',
    audience: 'BMCM applicants, trainees, TCom and admins',
    startHere: 'A new trainee starts by finding the current BMCM batch and following its Training record. Current members and officers can use the same path to check the required milestones.',
    steps: {
      register: step([0, 0], 'Register for BMCM', 'Applicant · TCom', 'Start on the BMCM course page and confirm the current intake and enrolment route with TCom. A site account or a membership inquiry is not course enrolment. Non-members may be blocked from self-registering on a Training Climb record.', {
        link: { to: '/training/bmcm', label: 'BMCM course page' },
        detailWorkflow: 'bmcm-enrollment',
        substeps: [
          ['manual', 'Check eligibility, the enrolment window, fee instructions and whether the batch uses an online or officer-assisted path.'],
          ['record', 'Use only the batch Training record TCom confirms. A calendar session roster is for session attendance, not batch enrolment.'],
        ],
      }),
      fee: step([0, 1], 'Pay the registration fee', 'Trainee · TCom', 'Pay the batch fee using its payment instructions. Session-specific fees may be separate; a fee displayed on the calendar is not a payment record.', {
        link: { to: '/account/climbs', label: 'My climbs' },
        detailWorkflow: 'money',
        substeps: [
          ['manual', 'Make the payment. TCom or an admin checks it against the receiving account; uploading proof does not verify payment.'],
          ['record', 'Submit the proof in My climbs. The reviewer records Verify or Reject on the batch’s registration.'],
        ],
      }),
      attend: step([0, 2], 'Join training sessions', 'Trainee · training officers', 'Follow the BMCM schedule for lessons, practicals and training hikes. A standalone Training Climb has separate registration and requirements.', {
        substeps: [
          ['manual', 'Read the session agenda, prepare the required gear and attend the training.'],
          ['record', 'Officers add trainees to the relevant session roster and post meeting links and materials there.'],
          ['automated', 'The site limits private materials to trainees on that roster and authorized editors. Paying the batch fee does not add you to every roster.'],
        ],
      }),
      complete: step([0, 3], 'Complete required sessions', 'Trainee · TCom', 'Finish the required BMCM sessions. TCom checks attendance and follows up on missed requirements before clearing the trainee for the next step.', {
        link: { to: '/training/trainees', label: 'Trainee tracker' },
        detailWorkflow: 'bmcm-progress',
        substeps: [
          ['record', 'Tick actual attendance on the session page or in Trainee tracker. The tracker also lets TCom mark graduation where appropriate.'],
          ['automated', 'Once all required attendance is recorded, the tracker shows Graduated. This is training completion, not full membership.'],
        ],
      }),
      induction: step([0, 4], 'Get inducted', 'Trainee · MMS officers', 'Officers confirm readiness and arrange the induction. The trainee takes part in the induction rites at the scheduled activity.', {
        kind: 'manual',
        substeps: [
          ['record', 'Publish the activity details on the calendar. Publishing the schedule or marking a session attended does not record an individual’s induction.'],
        ],
      }),
      oath: step([0, 5], 'Take the oath', 'Trainee · TCom', 'Take the MMS oath at the assigned event after induction.', {
        kind: 'manual',
        substeps: [
          ['record', 'In Trainee tracker, select the Oath taking event and tick Taken only after the trainee takes the oath.'],
        ],
      }),
      membership: step([0, 6], 'Become a full-fledged member', 'Admin', 'Once MMS confirms membership, an admin updates the account. Graduation and the oath-taking record do not automatically change Membership stage. Trainee tracker lists accounts whose training is ahead of their stage (Trainee until graduated, Probationary after, Full-fledged once also inducted and the oath is taken), and an admin confirms each update.', {
        link: { to: '/admin/users', label: 'User accounts' },
        substeps: [
          ['record', 'In Trainee tracker → Membership stage, press Update and confirm. Or, in User accounts under Membership, set Account type to Member and Membership stage to Full-fledged member. Record the confirmed Batch and Membership number when available.'],
        ],
      }),
    },
    connections: [['register', 'fee'], ['fee', 'attend'], ['attend', 'complete'], ['complete', 'induction'], ['induction', 'oath'], ['oath', 'membership']],
  }),
  bmcmEnrollment: workflow({
    id: 'bmcm-enrollment', title: 'BMCM batch enrolment access',
    intro: 'The site account and BMCM enrolment are separate. A first-time applicant may not be able to self-register on the Training Climb record because that form checks for an MMS member account.',
    audience: 'BMCM applicants, TCom and admins',
    startHere: 'Ask TCom how the current batch accepts applicants before paying or submitting personal information. Do not change an account’s membership stage just to pass the site check.',
    steps: {
      intake: step([0, 0], 'Confirm intake and the correct enrolment route', 'Applicant · TCom', 'Ask TCom whether the batch is accepting applicants, what requirements and fee apply, and whether enrolment is managed online or by an officer.', {
        kind: 'manual',
        link: { to: '/training/bmcm', label: 'BMCM course page' },
      }),
      account: step([0, 1], 'Use your own site account if instructed', 'Applicant', 'Create or sign in to your own account only if the confirmed enrolment route needs it. A sign-in, free account or membership inquiry does not make you an MMS member or enrol you in a batch.', {
        link: { to: '/account/sign-in', label: 'Sign in' },
      }),
      gate: step([0, 2], 'Does the account pass the Training Climb gate?', 'Site · applicant', 'Self-registration on a Training Climb checks for account type Member; admins have an exception. This gate does not determine BMCM admission.', { kind: 'decision' }),
      selfRegister: step([1, 3], 'Use the confirmed batch record', 'Eligible account holder · TCom', 'If the account passes the gate and TCom directs you to this record, complete that batch’s registration. The record is not a calendar session roster.', {
        substeps: [
          ['record', 'Submit through the correct Training Climb record and check My climbs for its status.'],
          ['manual', 'If the record, fee or requirements do not match TCom’s instructions, stop and confirm them before paying.'],
        ],
      }),
      blocked: step([0, 3], 'A non-member account cannot self-register', 'Applicant · TCom · admin', 'The current site blocks self-registration when the account is not marked Member. Do not use another person’s account or ask an admin to change membership status just to bypass this check.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Ask TCom to confirm the approved enrolment route for this applicant and batch.'],
          ['record', 'Admins can add participants to a Training Climb, but that record action is not proof of BMCM admission; use it only if TCom confirms it is the correct path.'],
        ],
      }),
      confirm: step([0, 4], 'Confirm your batch enrolment with TCom', 'Applicant · TCom', 'Ask TCom to confirm that your enrolment was recorded through the approved route and what to do next. Payment does not enrol you in a session, and no site record exists for an off-site process unless an officer records one.', {
        kind: 'manual',
      }),
    },
    connections: [['intake', 'account', 'TCom directs an online path'], ['intake', 'confirm', 'TCom directs an officer-assisted path'], ['account', 'gate'], ['gate', 'selfRegister', 'Account passes the gate'], ['gate', 'blocked', 'Account is not marked Member'], ['selfRegister', 'confirm'], ['blocked', 'confirm', 'After TCom confirms the route']],
  }),
  bmcmProgress: workflow({
    id: 'bmcm-progress', title: 'BMCM attendance and readiness',
    intro: 'TCom uses the tracker to compare each trainee’s attendance with the required sessions. Attendance, readiness, induction, oath-taking and full membership are separate records and decisions.',
    audience: 'BMCM trainees, session officers, TCom and admins',
    startHere: 'Trainees can check which required sessions remain. TCom starts with the correct batch year, verifies attendance and follows up on any gap before assigning an oath event.',
    steps: {
      batch: step([0, 0], 'Choose the trainee batch', 'TCom · training team', 'Open Trainee tracker and choose the batch year being reviewed. Confirm this is the correct cohort before interpreting the session columns.', { link: { to: '/training/trainees', label: 'Trainee tracker' } }),
      requirements: step([0, 1], 'Check the required sessions', 'TCom', 'In the session list, ★ marks a session set as Required to graduate. The tracker only evaluates those marked sessions; confirm with TCom if a requirement looks incomplete or incorrectly marked.'),
      attended: step([0, 2], 'Record actual attendance', 'Training officer', 'Open the relevant event’s Trainees list or use the tracker. Tick attendance only when the person attended; correct a mistaken tick with the responsible officer.', {
        kind: 'decision',
        substeps: [
          ['manual', 'Check the event records or confirm with the session officer when the attendance record is uncertain.'],
          ['record', 'Tick the person’s actual attendance on the event roster. The tracker shows that session’s attendance; it does not collect fees or grant membership.'],
        ],
      }),
      gap: step([1, 3], 'A required session is still missing', 'Trainee · TCom', 'A missed required session is a training gap, not an automatic site decision about whether a make-up is allowed.', {
        kind: 'decision',
        substeps: [
          ['manual', 'Contact TCom to confirm the next step and whether any approved alternative exists. Do not assume a make-up session or exception.'],
          ['record', 'If an attendance record is wrong, ask the responsible session officer to verify and correct that event roster.'],
        ],
      }),
      ready: step([0, 3], 'Confirm ready for the next step', 'TCom', 'Graduated means every required session is ticked, or TCom explicitly uses Mark graduated. The site does not enforce wider policy, check fees or promote the person to full membership.', {
        kind: 'decision',
        substeps: [
          ['automated', 'The tracker shows Graduated when all marked required attendance is complete.'],
          ['record', 'If TCom confirms a valid exception, an authorized reviewer can use Mark graduated; that override is recorded separately from attendance.'],
        ],
      }),
      induction: step([0, 4], 'Induction hike', 'TCom', 'The Induction and oath list on the Trainee tracker lists people ready for their induction hike, from any batch year, with or without a site account.', {
        kind: 'decision',
        substeps: [
          ['record', 'Add a person as ready for induction (name and batch). After the hike, tick Inducted and note where and when.'],
          ['manual', 'TCom confirms who qualifies; the list does not decide eligibility.'],
        ],
      }),
      oath: step([0, 5], 'Assign and record oath-taking', 'TCom', 'Choose an eligible Oath taking event for a ready trainee. The event choice is a plan, not proof the trainee took the oath.', {
        substeps: [
          ['record', 'Select the event in the trainee’s Oath taking field (on the Induction and oath list, only once Inducted is ticked). After the ceremony, tick Taken only when confirmed.'],
          ['manual', 'If the trainee misses the event or the event changes, check with TCom and update the tracker to reflect the confirmed plan.'],
        ],
      }),
      member: step([0, 6], 'Record confirmed full membership', 'Admin', 'After MMS confirms membership, update the account’s Membership stage in User accounts. Neither readiness nor the oath checkbox changes the account automatically.', {
        link: { to: '/admin/users', label: 'User accounts' },
        substeps: [
          ['record', 'Set Account type to Member, Membership stage to Full-fledged member, and the confirmed Batch and Membership number when available.'],
        ],
      }),
    },
    connections: [['batch', 'requirements'], ['requirements', 'attended'], ['attended', 'gap', 'Required session missing'], ['attended', 'ready', 'All required sessions ticked'], ['gap', 'attended', 'After TCom confirms/correction'], ['ready', 'induction'], ['induction', 'oath', 'Inducted'], ['oath', 'member', 'After oath and MMS confirmation']],
  }),
  climbRegistration: workflow({
    id: 'open-climb-registration', title: 'Open Climb registration outcomes',
    intro: 'Seat status and payment verification are different decisions. Follow the participant’s path from the public climb page, then follow the officer’s status and receipt work. A confirmed place is not the same as a verified payment.',
    audience: 'Guests, members and climb-registration officers',
    startHere: 'Participants start at the Open Climb page; officers use Registrations. The path differs when online registration is disabled, the climb is closed, the account already has a registration, or someone joined offline.',
    steps: {
      start: step([0, 0], 'Open the public climb page', 'Guest or member', 'Review the route, dates, fees, requirements and places before registering. Training Climbs use a different member-only path.', {
        link: { to: '/activities/open-climbs', label: 'Open Climbs' },
        substeps: [
          ['manual', 'Read the posted plan and confirm the climb suits your party. Ask the listed contact if important details are missing.'],
          ['record', 'Sign in and start Register from the climb page. A site account is required; it is not itself proof of membership.'],
        ],
      }),
      access: step([0, 1], 'Check registration access and existing records', 'Site · participant', 'The route depends on the registration switch, climb status, sign-in state and whether this account already has a registration.', { kind: 'decision' }),
      disabled: step([1, 2], 'Online registration is disabled', 'Signed-in participant · climb officer', 'The registration page offers Notify me when registration is switched off. This records an Interested RSVP, not a seat or a climb-registration waitlist.', {
        substeps: [
          ['on-site', 'Sign in and select Notify me when registration opens. A signed-out visitor cannot submit this RSVP from the registration page.'],
          ['record', 'Officers can review Waiting for registration and copy emails for BCC from the climb’s Registrations page. They contact people manually; the RSVP does not reserve a place or send an automatic notice.'],
        ],
      }),
      closed: step([1, 2], 'The climb is not open for registration', 'Participant · climb officer', 'When registration is enabled, the form closes for cancelled, completed, postponed or otherwise non-Open climbs. Check the public climb status and ask the officer if the next step is unclear.', {
        kind: 'manual',
        link: { to: '/activities/open-climbs', label: 'Open Climbs' },
      }),
      signIn: step([0, 2], 'Sign in or create a free account', 'Participant', 'Open Climb registration requires a site account, but not MMS membership. Sign in with your own account; guests are welcome when the climb is open.', {
        link: { to: '/account/sign-in', label: 'Sign in' },
      }),
      checkError: step([1, 3], 'The site could not check existing registrations', 'Participant', 'The form remains closed if the duplicate-registration check fails. Check the connection and use Retry registration check; a failed check does not allow registration.', {
        kind: 'manual',
        substeps: [
          ['on-site', 'Select Retry registration check after restoring the connection.'],
          ['manual', 'If the check still fails, contact an authorized officer rather than submitting through another account.'],
        ],
      }),
      existing: step([1, 3], 'This account already has a registration', 'Participant', 'The site does not open a second registration for the same account and climb. Check the existing status in My climbs; if it is cancelled or rejected, ask an admin about reinstatement.', {
        link: { to: '/account/climbs', label: 'My climbs' },
      }),
      walkIn: step([2, 3], 'Record someone who joined offline', 'Climb officer', 'An authorized officer can add a walk-in from the climb’s Registrations page. This is a separate officer-recorded path, not self-registration.', {
        link: { to: '/admin', label: 'Climbs admin' },
        substeps: [
          ['record', 'Enter the participant details, joining type and actual status. Check capacity and requirements before confirming; the walk-in record does not sign a waiver or complete missing documents for them.'],
          ['record', 'Enter cash only when actually received. The site records received walk-in cash as verified; leaving cash blank does not create a payment.'],
        ],
      }),
      blocked: step([1, 4], 'The registration check still fails', 'Participant · climb officer', 'If the duplicate-registration check still fails after retrying, contact an authorized officer to confirm the current status. Do not use another person’s account or send private data in a public channel.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Ask whether the climb is accepting registrations and what requirements remain. The officer must check capacity before promising a place.'],
        ],
      }),
      form: step([0, 2], 'Complete the party registration', 'Participant', 'Enter the requested participant details, household/guest information, waiver, service choices and required documents. Review the fee total and terms before submitting.', {
        link: { to: '/activities/open-climbs', label: 'Find an Open Climb' },
        substeps: [
          ['on-site', 'Use Profile to correct saved details before submitting if they are wrong. Choose each guest and optional service deliberately.'],
          ['automated', 'The site applies the eligible member/guest fee rules and calculates the selected charges; it does not verify a payment receipt.'],
        ],
      }),
      pending: step([0, 3], 'Registration received as pending', 'Site · climb officer', 'New registrations start pending. An officer reviews and confirms or changes status. Check My climbs for the current result.', {
        kind: 'decision',
        link: { to: '/account/climbs', label: 'My climbs' },
        substeps: [
          ['automated', 'The site checks party headcount against the climb capacity and automatically waitlists a party when the seats do not fit.'],
          ['record', 'The officer reviews the registration in Climbs admin → Registrations, including participant count and submitted documents.'],
        ],
      }),
      wait: step([1, 4], 'A place is waitlisted', 'Site · participant · officer', 'A waitlisted registration does not hold a seat. It is not confirmation. The climb may be full or have a waitlist that officers manage.', {
        substeps: [
          ['automated', 'If a seat opens and automatic promotion is enabled, the next eligible waitlisted registration returns to pending for officer confirmation.'],
          ['record', 'Check My climbs for the current status. After promotion to pending, wait for the officer’s confirmation before treating the place as confirmed.'],
          ['manual', 'If no place opens or timing is unclear, contact the climb officer. Do not self-promote or travel based only on the waitlist.'],
        ],
      }),
      confirm: step([0, 4], 'Officer confirms the place', 'Climb officer', 'The officer changes the registration status after reviewing availability and requirements. Confirmed is a seat status; it does not prove payment is verified.', {
        kind: 'decision',
        substeps: [
          ['record', 'In the registration row, select Confirmed when approved. A cancelled, rejected or waitlisted row must not be treated as confirmed.'],
          ['automated', 'The site updates the participant status and sends the supported status notice. A notice is not approval for any missing document.'],
        ],
      }),
      cancel: step([1, 5], 'Cancel or resolve a cancelled/rejected registration', 'Participant · climb officer', 'A participant can cancel a pending, confirmed or waitlisted registration in My climbs before the climb ends when site writes are enabled. Officers can also cancel or reject a registration. Cancellation does not issue a refund automatically; the displayed refund policy is still a draft.', {
        kind: 'manual',
        substeps: [
          ['record', 'For self-cancellation, choose Cancel registration in My climbs and optionally enter a reason. Officers record administrative status changes in Registrations.'],
          ['manual', 'Check the exact status and ask the officer about any refund or reinstatement. Do not treat the draft policy as approved or assume a refund amount or deadline.'],
        ],
      }),
      payment: step([0, 5], 'Submit and review payment separately', 'Participant · payment reviewer', 'Payment is a separate path from seat status. A submitted proof is not verified money, and a verified payment does not itself confirm a place.', {
        kind: 'decision',
        detailWorkflow: 'money',
        substeps: [
          ['manual', 'Follow the climb’s instructions to pay and check the receiving-account record with the reviewer if needed.'],
          ['record', 'Submit proof in My climbs. An authorized officer opens it and records Verify or Reject with reviewer and time.'],
        ],
      }),
      correction: step([1, 6], 'Correct rejected payment proof', 'Participant', 'Read the reviewer’s reason in My climbs, fix the incorrect amount or proof and resubmit. If you do not understand the rejection, ask the reviewer before sending another payment.', { link: { to: '/account/climbs', label: 'My climbs' } }),
      paid: step([0, 6], 'Payment recorded as verified', 'Payment reviewer · climb officer · participant', 'The reviewer has recorded Verify for the submitted amount, or an officer recorded cash actually received from a walk-in. Check My climbs when there is an account; this does not change registration seat status.', {
        kind: 'manual',
        link: { to: '/account/climbs', label: 'My climbs' },
      }),
    },
    connections: [
      ['start', 'access'],
      ['access', 'disabled', 'Online registration disabled'],
      ['disabled', 'access', 'When registration opens'],
      ['disabled', 'signIn', 'Signed out; sign in to request notice'],
      ['access', 'closed', 'Climb is not Open'],
      ['access', 'signIn', 'Signed out'],
      ['signIn', 'access', 'After sign-in'],
      ['access', 'checkError', 'Registration check failed'],
      ['checkError', 'access', 'Retry check'],
      ['checkError', 'blocked', 'Retry still fails'],
      ['access', 'existing', 'Registration already exists'],
      ['existing', 'start', 'Review the existing record'],
      ['access', 'form', 'Signed in, not registered, climb Open'],
      ['start', 'walkIn', 'Officer records an offline joiner'],
      ['walkIn', 'confirm', 'Officer confirms a place'],
      ['walkIn', 'wait', 'Walk-in is waitlisted'],
      ['walkIn', 'pending', 'Officer leaves status pending'],
      ['walkIn', 'paid', 'Cash actually received'],
      ['form', 'pending', 'Seat status'],
      ['form', 'payment', 'Payment proof'],
      ['pending', 'wait', 'Capacity full'],
      ['wait', 'pending', 'Seat opens / promotion'],
      ['pending', 'confirm', 'Officer confirms'],
      ['pending', 'cancel', 'Participant cancels / officer cancels or rejects'],
      ['wait', 'cancel', 'Participant cancels before the climb ends'],
      ['confirm', 'cancel', 'Participant cancels before the climb ends'],
      ['payment', 'correction', 'Rejected'],
      ['correction', 'payment', 'Resubmit'],
      ['payment', 'paid', 'Verified'],
    ],
  }),
  climbCloseout: workflow({
    id: 'open-climb-closeout', title: 'Open Climb reports and ExeCom handover',
    intro: 'After every completed Open Climb, officers prepare two reports in parallel: the activity report and the financial report. ExeCom receives both; remaining funds are a separate handover to record. Filing and review are not the same thing.',
    audience: 'Open Climb officers, finance reviewer and ExeCom',
    startHere: 'Begin by checking the final climb status. A completed Open Climb follows the post-climb report (two parts). For a postponed or cancelled climb, confirm the applicable report, refund and funds-handover requirements with ExeCom; do not assume the completed-climb process applies.',
    steps: {
      status: step([0, 0], 'Check the final climb status', 'Climb officers', 'Use the actual outcome, not the original plan, to choose the next process.', { kind: 'decision' }),
      completed: step([1, 0], 'Confirm completion and gather actuals', 'Climb officers', 'The site sets an open or closed climb to Completed at 9 a.m. the day after its last day (not cancelled, postponed or draft ones); officers can set it sooner. Then compare the plan with what actually occurred. Completion does not file reports.', {
        substeps: [
          ['record', 'Update the registration-level no-show flags and actual expenses/refunds in the climb records; a no-show flag is not a full attendance record and does not track each guest. Preserve the ITI separately from field changes.'],
          ['manual', 'Use the field attendance notes to report actual headcount, including guests, itinerary changes and supporting records. Keep private participant information restricted.'],
        ],
      }),
      exception: step([1, 1], 'The climb was postponed or cancelled', 'Climb officers · ExeCom', 'Do not mark a postponed or cancelled climb Completed to trigger this flow. Confirm with ExeCom what activity or financial reporting, refunds and funds handover are required for the actual outcome.', {
        kind: 'manual',
        substeps: [
          ['record', 'Keep the climb status and any rescheduled date accurate in the climb record. Record only expenses, receipts or refunds that actually occurred.'],
          ['manual', 'Ask ExeCom for the applicable post-climb report requirements; no separate site workflow or policy for these exceptions is defined here.'],
        ],
      }),
      activity: step([0, 1], 'Prepare the activity report', 'Climb officers', 'Describe actual attendance/headcount, route and ITI deviations, safety/events, feedback and follow-up. Say what happened, not only what was planned.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Check the roster with actual headcount including guests, and reconcile field changes with the climb lead.'],
          ['manual', 'Send the report to ExeCom through the agreed off-site process until the site post-climb report is released.'],
        ],
      }),
      finance: step([1, 1], 'Prepare the financial report', 'Climb officers · finance reviewer', 'Reconcile actual collections and spending. Use Finance to inspect records, but prepare the required report through the agreed current off-site process.', {
        kind: 'manual',
        link: { to: '/finance', label: 'Finance' },
        substeps: [
          ['record', 'List verified collections, recorded refunds, actual expenses and collected MMS income separately. Review receipts and expenses on the climb record.'],
          ['manual', 'Compare site totals with receiving-account transactions and receipts. Unpaid balances and unverified proofs are not cash; budgets are not actual expenses.'],
          ['manual', 'Report a shortfall explicitly. If a surplus remains, state the amount actually handed over to ExeCom and keep its handover evidence.'],
        ],
      }),
      both: step([0, 2], 'Check that ExeCom received both reports', 'Climb officers · ExeCom', 'The activity and financial reports are separate deliverables and should be sent together through the agreed offline process. Do not treat either one as proof the other exists.', {
        kind: 'decision',
        substeps: [
          ['manual', 'Confirm both reports reached ExeCom; follow up with the responsible officer if either is missing. No deadline or reminder cadence is defined here.'],
          ['record', 'Post-climb reports counts reports awaiting review, with corrections requested, not filed, overdue or without an officer link; filter by stage or climb.'],
          ['planned', 'The unreleased post-climb report adds a private warning, officer reminders, Save draft and Submit both reports to ExeCom under the completed climb. Saving a draft is not filing.'],
        ],
      }),
      handover: step([0, 3], 'Hand over and record remaining funds', 'Climb officers · ExeCom', 'Subtract refunds, actual expenses and collected MMS income from verified collections. Hand over only a positive remainder; report zero or a shortfall otherwise.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Unpaid expected MMS income does not reduce the handover. Allocate verified payments after refunds proportionally across priced fee lines.'],
          ['manual', 'Transfer or deliver the actual remaining amount using the agreed MMS process. Confirm receipt with ExeCom.'],
          ['manual', 'Record the handed-over amount and confirmation alongside the financial report outside the site until the post-climb report is released.'],
          ['planned', 'In the unreleased post-climb report, record the actual handover date and recipient before filing a report with a surplus.'],
        ],
      }),
      review: step([0, 4], 'ExeCom reviews the post-climb report', 'ExeCom', 'ExeCom reviews the activity, finance reconciliation and handover. Review is a committee action, not an automatic result of marking the climb completed or sending the reports.', {
        kind: 'manual',
        substeps: [
          ['manual', 'Discuss discrepancies, shortfalls and follow-up through the agreed committee process. Track agreed work separately in Tasksboard.'],
          ['planned', 'The unreleased Post-climb reports page allows ExeCom to request corrections or approve the filed version and confirm receipt of any handover. Tasksboard Done is not report approval.'],
        ],
      }),
    },
    connections: [['status', 'completed', 'Completed'], ['status', 'exception', 'Postponed / cancelled'], ['completed', 'activity', 'Activity report'], ['completed', 'finance', 'Financial report'], ['activity', 'both'], ['finance', 'both'], ['both', 'handover', 'Remaining funds'], ['both', 'review', 'Reports received'], ['handover', 'review']],
  }),
  sessionDelivery: workflow({
    id: 'training-session-delivery', title: 'Calendar training session, roster and attendance',
    intro: 'A BMCM calendar session can be a class or a training hike. The calendar event holds its session fee schedule; its trainee roster records session access and attendance. A linked Training record handles the batch record, payment receipts and actual costs. It does not become a Training Climb registration.',
    audience: 'Trainees, training officers, event editors and TCom',
    startHere: 'Trainees start at the course schedule and event page. Officers start with the correct published event, then verify the roster before sharing private materials or marking attendance.',
    steps: {
      schedule: step([0, 0], 'Find the course session', 'Trainee · visitor', 'Open the BMCM/course page or Calendar of Activities, then open the event details. Check the date, place, agenda, gear and any posted changes before travelling.', {
        link: { to: '/training/bmcm', label: 'BMCM course page' },
        substeps: [
          ['automated', 'Published calendar events tagged with the course feed that course’s session schedule. A schedule listing does not enrol a trainee.'],
          ['manual', 'If the event is missing or its instructions conflict, ask the named training officer before relying on old details.'],
        ],
      }),
      publish: step([0, 1], 'Create and publish the session', 'Event editor · reviewer', 'Create the source calendar event with its course, schedule, location, content, speaker and officers. For hikes, add climb roles and the ITI. Use the source event page to correct it.', {
        link: { to: '/activities/calendar', label: 'Calendar of Activities' },
        substeps: [
          ['record', 'Enter session-specific fee lines in Edit event. Fee lines and Expenses are stored apart from the public event; only BOT, ExeCom and TCom see Expenses.'],
          ['manual', 'Check the agenda, materials, location and fee instructions before publishing; correct sample details rather than treating them as confirmed.'],
        ],
      }),
      record: step([0, 2], 'Link the batch Training record', 'Event editor · TCom', 'When registration or payment is managed through a Training record, link the correct existing record to the event. A fee shown on the calendar does not create an enrolment/payment record.', {
        substeps: [
          ['record', 'Use the event editor’s Training record field when the record exists and is confirmed.'],
          ['automated', 'Officers and speakers with an account on the published event are registered on the linked record and told what to pay before the event. An Attended tick registers anyone missed.'],
          ['manual', 'If there is no suitable record, ask TCom/admin to confirm the batch record. Do not create a duplicate record or charge a second fee.'],
        ],
      }),
      roster: step([0, 3], 'Add the trainee to the session roster', 'TCom · session organizer', 'Course enrolment and session attendance are separate. Verify the trainee’s account where available and add them to this event’s roster.', {
        substeps: [
          ['record', 'In the event’s Trainees tools, add the correct account-linked person. Keep any name-only entry distinct until identity is confirmed. Officers and speakers set on the event count as participants automatically; do not add them as trainees.'],
          ['automated', 'Only listed trainees and authorized editors can use private links/materials. A public event page does not grant roster access.'],
        ],
      }),
      access: step([0, 4], 'Can the trainee see private materials?', 'Trainee · session officer', 'Only use the materials shared with the event roster. Do not forward private meeting links to unlisted people.', { kind: 'decision' }),
      resolve: step([1, 5], 'Ask the session officer to correct access', 'Trainee · session officer', 'If the trainee should be on the roster, contact the event organizer/TCom to verify and correct the event participant entry. Do not use another account.'),
      attend: step([0, 5], 'Attend the session or hike', 'Trainee · training officers', 'Attend the published event and follow the officer briefing. For a hike, the roster remains the training attendance source even though climb-style roles and an itinerary are shown.', {
        substeps: [
          ['manual', 'Follow the instructor and field-safety directions; tell the officer about any departure or attendance correction.'],
          ['record', 'Officers record actual attendance on the event’s trainee roster. A planned calendar entry or registration payment is not an attendance tick.'],
        ],
      }),
      attendance: step([0, 6], 'Check the attendance record', 'Trainee · TCom', 'Use the event roster or the BMCM Trainee tracker to review recorded attendance. If it is wrong, ask the session officer to verify and correct the source event roster.'),
      finance: step([1, 6], 'Review related course/session money', 'TCom · finance officer', 'The event editor holds session fee lines and, without a Training record, the officers’ expenses. When linked, the Training record holds the related receipt/payment and actual-expense records; do not enter the same charge or cost twice.', { link: { to: '/finance', label: 'Finance' }, detailWorkflow: 'money' }),
      audit: step([0, 7], 'Carry evidence into TCom review', 'Training officers · TCom', 'TCom reviews delivery, attendance, safety and costs. Send findings and agreed follow-up through the current committee process; structured in-site review outcomes are not available.'),
    },
    connections: [['schedule', 'publish', 'Officer route'], ['schedule', 'roster', 'Trainee route'], ['publish', 'record'], ['record', 'roster'], ['roster', 'access'], ['access', 'resolve', 'Not on roster'], ['resolve', 'roster', 'After correction'], ['access', 'attend', 'Roster access'], ['attend', 'attendance'], ['attend', 'finance'], ['attendance', 'audit'], ['finance', 'audit']],
  }),
  trainingClimbDelivery: workflow({
    id: 'training-climb-delivery', title: 'Training Climb registration and field work',
    intro: 'A Training Climb is a climb-type Training record for a field activity requiring climb-style registration and operations. It is listed under BMCM and the calendar, not the Open Climbs list.',
    audience: 'Trainees, Training Climb officers, admins and TCom',
    startHere: 'Trainees start on the Training Climb page. Officers start with preparation, member eligibility, the climb registration and field checklist. Calendar attendance is a different branch.',
    steps: {
      prep: step([0, 0], 'Prepare and publish the Training Climb', 'Training climb lead · admin', 'Use Climb preparation for route, permits/contacts, objectives, ITI, officers, capacity, documents, fees and logistics. Confirm off-site arrangements before opening registration.', {
        detailWorkflow: 'climb-preparation',
        link: { to: '/admin', label: 'Climbs admin' },
      }),
      eligible: step([0, 1], 'Check Training eligibility', 'Trainee · site', 'Ordinary self-registration requires an MMS member account. The site also checks Who can register on the Training record: a BMCM batch takes any MMS member; a later course needs attendance ticked on its BMC Proper session for the same account; blank means nobody can register or be added by an officer.', { kind: 'decision' }),
      fix: step([1, 2], 'Resolve an unverified account or intake', 'Trainee · TCom · admin', 'Ask an admin to check membership or TCom to verify the intake and attendance. Do not infer attendance from payment, graduation or a name on the roster. Existing registrations are not rewritten.', {
        kind: 'manual',
        link: { to: '/admin/users', label: 'User accounts' },
      }),
      register: step([0, 2], 'Register for the Training Climb', 'Eligible MMS member · admin', 'Use the Training Climb registration form. Review the waiver, fee choices, required documents, event-specific details and current capacity before submitting.', {
        substeps: [
          ['record', 'Submit through the climb page. The registration and roster are attached to this Training Climb record.'],
          ['automated', 'The candidate checks the intake and, where required, BMC Proper attendance before creating a registration. It calculates the selected charges; it does not verify payment proof.'],
        ],
      }),
      status: step([0, 3], 'Wait for an officer status decision', 'Training climb officer', 'New places may be pending or waitlisted. A waitlist is not a confirmed place. Check My climbs and follow the officer status.', { kind: 'decision' }),
      wait: step([1, 4], 'Follow a waitlisted place', 'Trainee · Training climb officer', 'Wait for an available seat and officer confirmation. If the place is promoted, the status returns to pending and still needs officer confirmation.', {
        substeps: [
          ['automated', 'Where automatic waitlist promotion is enabled, a freed place returns the eligible waitlisted registration to pending.'],
          ['record', 'The officer reviews the pending registration in Registrations and confirms or changes its status.'],
        ],
      }),
      payment: step([1, 4], 'Submit and verify payment proof separately', 'Trainee · payment reviewer', 'Payment follows the Training Climb fee schedule, but it does not confirm or cancel a seat. The reviewer’s Verify or Reject decision is a separate money outcome.', {
        detailWorkflow: 'money',
        substeps: [
          ['manual', 'Pay using the climb’s stated instructions and compare the actual payment with the receiving-account record.'],
          ['record', 'Submit proof in My climbs. An authorized reviewer records Verify or Reject; a receipt submission is not verified funds.'],
        ],
      }),
      field: step([0, 5], 'Confirm requirements and prepare the field copy', 'Training climb officers', 'Before the activity, reconcile confirmed places, participant needs and field arrangements.', {
        substeps: [
          ['on-site', 'Check Registrations, documents, transport/pickups and the ITI.'],
          ['manual', 'Brief participants, check actual headcount and prepare required offline field copies. Keep roster/health data confidential.'],
          ['record', 'Update source climb details or participant assignments when confirmed changes occur.'],
        ],
      }),
      run: step([0, 6], 'Run the climb and record actual attendance', 'Training climb officers', 'Record what happened in the field and the actual participants. A training climb does not use a calendar session roster as its registration list.', {
        substeps: [
          ['manual', 'Check the party at assembly, record changes/no-shows and gather safety and activity notes.'],
          ['record', 'Mark the climb Completed, update no-shows and record actual costs on the Training record. The tracker may use its registration attendance data.'],
        ],
      }),
      audit: step([0, 7], 'Submit training evidence to TCom', 'Training climb officers · TCom', 'TCom reviews objectives, actual delivery, attendance, safety and costs. ExeCom separately reviews overall training. Use Tasksboard for follow-up, not as the formal review outcome.', {
        detailWorkflow: 'committee-task-lifecycle',
      }),
    },
    connections: [['prep', 'eligible'], ['eligible', 'fix', 'Not verified'], ['fix', 'eligible', 'After review'], ['eligible', 'register', 'Eligible'], ['register', 'status', 'Seat status'], ['register', 'payment', 'Payment proof'], ['status', 'wait', 'Waitlisted'], ['wait', 'status', 'Place returns to pending'], ['status', 'field', 'Confirmed'], ['field', 'run'], ['run', 'audit']],
  }),
  taskLifecycle: workflow({
    id: 'committee-task-lifecycle', title: 'Committee agreement to completed task',
    intro: 'Meetings and Chats are where committees discuss and decide. Tasksboard records the agreed action, owner and progress; it does not replace minutes, authorize a payment or approve the related program record.',
    audience: 'BOT, ExeCom, TCom and task owners',
    startHere: 'Start with the upcoming committee discussion and unresolved tasks. After people agree the action, record the owner, due date and checklist, then keep the linked source record current.',
    steps: {
      prepare: step([1, 0], 'Prepare the agenda from open actions', 'Committee lead', 'Filter Tasksboard by committee, status and owner. Table, Board and Timeline show the same tasks in different views.', {
        link: { to: '/admin/tasks', label: 'Tasksboard' },
        substeps: [
          ['on-site', 'Check blocked, unassigned, overdue and upcoming work. Use Timeline for due-date overlap and filtered CSV if needed.'],
          ['automated', 'Tasks past their due date display as overdue using Manila date; signed-in owners see their due-soon work summary.'],
        ],
      }),
      discuss: step([1, 1], 'Discuss and decide in the right place', 'Committee members', 'Use the committee meeting or authorized private Chat. Preserve official decisions in the MMS-approved minutes or review record, not only in the task text.', {
        detailWorkflow: 'committee-discussions',
        kind: 'manual',
      }),
      action: step([1, 2], 'Record the agreed action', 'Committee lead', 'Create a task under the responsible committee. Use a short action title and enough context for an owner to act safely.', {
        substeps: [
          ['record', 'Set committee, owner who has access, status, relevant dates, checklist, notes and related climb/link. Do not copy private participant health or contact data into a shared task.'],
          ['automated', 'Assignment sends the supported in-site notification; unfinished tasks appear in the owner’s Profile task area.'],
        ],
      }),
      work: step([1, 3], 'Do the work and update its source', 'Task owner', 'Carry out the real-world task, then update both the task and the record that is actually affected.', {
        kind: 'decision',
        substeps: [
          ['manual', 'Call the provider, run the session, check a report or make the agreed handoff as assigned. A task does not do the real-world action for you.'],
          ['record', 'Set status To do, Doing, Blocked or Done. Update the associated climb/event/finance record separately with confirmed information. Use History to review recorded task edits.'],
          ['on-site', 'If blocked, record the reason, next action and who must unblock it; raise it at the next committee discussion.'],
        ],
      }),
      verify: step([1, 4], 'Verify the outcome and close or follow up', 'Committee lead · task owner', 'At the next discussion, check evidence of completion, decide whether to close or create follow-up, and update any required official decision record. Done alone does not approve expenses, climbs or reports.'),
    },
    connections: [['prepare', 'discuss'], ['discuss', 'action'], ['action', 'work'], ['work', 'verify', 'Done / blocked for review'], ['verify', 'prepare', 'Next meeting']],
  }),
  accountSetup: workflow({
    id: 'account-setup', title: 'Create an account and find your next step',
    intro: 'Sign-in identifies a person. A saved profile, MMS membership and a role with committee access are different steps managed in different records.',
    audience: 'First-time visitors, guests and current members',
    startHere: 'If you do not have a sign-in, create one. If you already have one, sign in and review your Profile. Only follow the admin path when asking an authorized administrator to correct membership or access.',
    steps: {
      signIn: step([0, 0], 'Create or sign in to your account', 'Visitor · account holder', 'Use the site’s supported sign-in method. Creating a sign-in does not enroll you in BMCM or make you an MMS member.', {
        link: { to: '/account/sign-in', label: 'Sign in' },
        kind: 'decision',
      }),
      recover: step([1, 1], 'Can’t sign in?', 'Account holder', 'Use account recovery for your own account. Do not make a duplicate account to work around an existing identity.', {
        kind: 'manual',
        substeps: [
          ['on-site', 'Use the sign-in recovery link and follow the instructions delivered through the configured account channel.'],
          ['manual', 'If recovery does not work, contact an admin through the published MMS contact route to confirm account ownership.'],
        ],
      }),
      profile: step([0, 1], 'Complete and check Profile', 'Account holder', 'Review your saved name and contact/emergency information before using it in a registration. Keep private details accurate; don’t add them to public posts.', {
        link: { to: '/account/details', label: 'Profile' },
      }),
      next: step([0, 2], 'Choose the right member path', 'Guest · trainee · MMS member', 'Use Open Climbs as a guest if you are eligible; register for BMCM through the batch Training record; or use member pages and member rates only when your MMS membership is recorded. An inquiry is not an account upgrade.', {
        kind: 'decision',
        detailWorkflow: 'membership',
      }),
      personal: step([0, 3], 'Use your own account pages', 'Signed-in account holder', 'Use My climbs for your registrations/payments, My orders for merch, Activities for your activity history and Profile for your own details. Other participants’ records stay restricted.', {
        link: { to: '/account/climbs', label: 'My climbs' },
      }),
      access: step([1, 3], 'Need MMS membership or officer access?', 'Account holder · admin', 'Ask the proper admin to review membership or authorized role/group access. A public leadership card, speaker role or account sign-in does not grant management permissions.', {
        link: { to: '/admin/users', label: 'User accounts' },
        substeps: [
          ['manual', 'Explain what you need access to; never send a password, payment receipt or health document in a task or public chat.'],
          ['record', 'An admin updates the relevant membership stage, site role, committee group or linked leadership record separately.'],
        ],
      }),
    },
    connections: [['signIn', 'recover', 'If access fails'], ['recover', 'signIn', 'After recovery'], ['signIn', 'profile', 'Signed in'], ['profile', 'next', 'Choose a membership path'], ['next', 'access', 'Membership or officer access needed'], ['profile', 'personal', 'Use account tools']],
  }),
  committee: workflow({
    id: 'committee-discussions', title: 'Committee discussions',
    intro: 'Use meetings and private Chats for discussion. Use Tasksboard to prepare the agenda and track agreed actions. The board is shared by authorized officers; it is not a private discussion thread or a committee approval record.',
    audience: 'BOT, ExeCom, TCom and admins',
    startHere: 'Committee members begin with the agenda and open actions, discuss the issue in the right setting, then assign agreed work in Tasksboard.',
    steps: {
      agenda: step([1, 0], 'Prepare the discussion', 'Committee lead', 'Open Tasksboard before the meeting. Table, Board and Timeline show the same tasks in different views.', {
        link: { to: '/admin/tasks', label: 'Tasksboard' },
        detailWorkflow: 'committee-task-lifecycle',
        substeps: [
          ['on-site', 'Filter to ExeCom or TCom, then check blocked, unassigned, overdue and upcoming work. Use Timeline to spot overlapping due dates. Export the filtered CSV if needed for the meeting.'],
          ['automated', 'Mark unfinished tasks overdue using the Manila date and show the signed-in owner a summary of their due-soon work.'],
        ],
      }),
      discuss: step([1, 1], 'Discuss blockers and make decisions', 'Committee members', 'Review what changed, what needs a decision, and whether anything should be escalated. A task marked Done does not by itself approve a climb, expense or report.', {
        kind: 'manual',
        link: { to: '/chat', label: 'Chats' },
        substeps: [
          ['manual', 'Discuss priorities, options and handoffs in the committee meeting. Keep official decisions in the agreed minutes or review record.'],
          ['on-site', 'Use the appropriate private chat room for discussion between meetings. Share the task link only with people who can access the tracker.'],
        ],
      }),
      assign: step([1, 2], 'Turn decisions into assigned work', 'Committee lead · task owner', 'Example: ExeCom reviews an Open Climb plan and agrees that a logistics officer will confirm the LGU requirements before registration opens.', {
        substeps: [
          ['record', 'Record the agreed action as a task under the responsible committee. Set an owner who can open the board, due date and checklist. Use Notes or Related climb / Related link to preserve the decision context without exposing private participant information.'],
          ['automated', 'Notify the new owner in the bell when assigned or reassigned. Unfinished assigned tasks, and tasks with an open checklist item assigned to that person, appear under My tasks on Profile and as cards with their open sub-tasks under Assigned to me on the Tasksboard (items do not notify the bell).'],
        ],
      }),
      track: step([1, 3], 'Update progress between meetings', 'Task owner', 'Update the board when progress changes so the next meeting starts with current information.', {
        substeps: [
          ['manual', 'Do the assigned work and confirm the result with the relevant officers. For example, call the LGU; changing the task status does not contact anyone.'],
          ['record', 'Tasksboard: set To do, Doing, Blocked or Done. Record checklist remarks, the blocker and next action. Update the related climb or event with confirmed details; completing the task does not change that record.'],
          ['on-site', 'Open History to see recorded edits and who made them.'],
        ],
      }),
      review: step([1, 4], 'Review actions at the next meeting', 'Committee lead', 'Check completed outcomes, unblock or reassign open items and agree on new due dates. TCom can use the same cycle for training follow-up; ExeCom keeps its wider program, finance and event oversight separate from individual task statuses.', { kind: 'manual' }),
    },
    connections: [['agenda', 'discuss'], ['discuss', 'assign'], ['assign', 'track'], ['track', 'review']],
  }),
  membership: workflow({
    id: 'membership', title: 'Joining MMS',
    intro: 'Join MMS offers two ways to get started. Creating an account, submitting an inquiry, joining a climb and becoming a member are different milestones.',
    audience: 'New visitors, guests and prospective members',
    startHere: 'Choose whether you want to join an Open Climb as a guest or ask MMS about membership. BMCM registration is a separate process; use the BMCM diagram for its full path.',
    steps: {
      join: step([0, 0], 'Choose how to get started', 'Visitor', 'Choose to climb as a guest or explore the MMS membership path. A site account or climb registration does not itself grant MMS membership.', { kind: 'decision', link: { to: '/membership/join', label: 'Join MMS' } }),
      climb: step([1, 1], 'Climb with MMS first', 'Guest', 'Create the account and complete Profile. Pick an Open Climb, register as an eligible guest, pay and upload proof in My climbs. Follow officer confirmation and requirements before joining.'),
      membershipPath: step([0, 1], 'Choose the membership path', 'Interested visitor', 'Ask MMS about membership, or follow BMCM if that is the next step for you. An inquiry does not enrol you in training, and a site account does not make you a member.', { kind: 'decision' }),
      ask: step([0, 2], 'Ask about membership', 'Interested account holder', 'Sign in and submit an inquiry. Every admin gets an in-app notice for each new inquiry, and admins see the count of recent inquiries on the Admin dashboard (Membership inquiries, 30 days) and open them in Site content → Inquiries, reply by email, then set Follow-up (Replied, Joined a climb, Enrolled in BMCM, No reply); blank means not answered yet. It does not auto-enrol you or change your account type.'),
      training: step([1, 2], 'Follow the BMCM pathway', 'Trainee · TCom', 'BMCM has its own sequence: batch registration, fee, required sessions, completion, induction and oath. Follow the detailed BMCM diagram; none of those steps alone changes account membership.', {
        detailWorkflow: 'bmcm-membership',
      }),
      record: step([1, 3], 'Record membership after MMS confirms it', 'Admin', 'Only after MMS confirms membership does an admin update account type, stage and batch in User accounts. Keep sign-in access, membership and committee roles separate.'),
    },
    connections: [['join', 'climb', 'Start with a guest climb'], ['join', 'membershipPath', 'Explore MMS membership'], ['membershipPath', 'ask', 'Ask about membership'], ['membershipPath', 'training', 'Follow BMCM'], ['ask', 'record', 'After MMS confirms'], ['training', 'record', 'After oath and MMS confirms']],
  }),
  merchandise: workflow({
    id: 'merchandise', title: 'Merchandise',
    intro: 'Merchandise uses its own orders and receipts. Linking an item to a climb does not add it to a climb registration or collect its payment there.',
    audience: 'Buyers and merchandise admins',
    startHere: 'Buyers start with an item whose order window is open. Admins start by publishing the item and clear payment and fulfillment through the order record.',
    steps: {
      publish: step([1, 0], 'Publish and open orders', 'Admin', 'Set photos, price, sizes, deadline, payment instructions and optional climb link. Published items appear in Merch and can be shown on a linked climb page.', { link: { to: '/activities/merch', label: 'Merchandise listings' } }),
      order: step([1, 1], 'Create the order', 'Signed-in buyer', 'Choose sizes and quantities while orders are open. The order is separate from any climb fee. If you already ordered the item, the form lists that order first so a second one is deliberate.', {
        kind: 'decision',
        link: { to: '/account/orders', label: 'My orders' },
      }),
      payment: step([1, 2], 'Upload or resubmit payment proof', 'Buyer', 'Follow the item’s payment instructions and submit proof in My orders. Proof is not payment verification; after rejection, read the reason before sending any further money.', {
        substeps: [
          ['manual', 'Pay through the instructions shown for the item.'],
          ['record', 'Upload the private proof in My orders.'],
        ],
      }),
      review: step([1, 3], 'Check payment proof', 'Admin', 'Verify the proof against the order amount. A cancelled order is not an unpaid active order. On the item’s orders page, Show → Receipt to check lists what waits for review.', { kind: 'decision' }),
      correct: step([0, 4], 'Correct rejected proof', 'Buyer · admin', 'Check My orders for the reviewer’s reason and submit the corrected receipt. Do not assume that submitting proof means the item is paid.'),
      cancel: step([0, 2], 'Cancel before receipt submission', 'Buyer', 'If you do not want the order, cancel it before uploading payment proof. Do not assume that cancellation after proof submission is available.', {
        link: { to: '/account/orders', label: 'My orders' },
      }),
      fulfil: step([1, 4], 'Prepare fulfilment', 'Admin', 'Use order and size totals and the admin export to prepare items and coordinate pickup. Use the order’s verification state rather than a submitted receipt as evidence of payment. At hand-over, press Mark claimed on the paid order; Show → Paid, not claimed is the claim list, and the buyer sees Claimed in My orders.'),
      finance: step([1, 5], 'Reconcile merchandise separately', 'Finance team', 'Review item totals in Finance, separating expected, verified and in-review amounts. Do not add merchandise orders to climb fees or treat cancelled orders as active demand.', { link: { to: '/finance', label: 'Financial report' } }),
    },
    connections: [['publish', 'order'], ['order', 'payment', 'Continue purchase'], ['order', 'cancel', 'Cancel before proof'], ['payment', 'review', 'Proof submitted'], ['review', 'correct', 'Rejected'], ['correct', 'payment', 'Resubmit'], ['review', 'fulfil', 'Verified'], ['fulfil', 'finance']],
  }),
  publishing: workflow({
    id: 'publishing', title: 'Publishing and privacy',
    intro: 'Published pages, private files and release notes are distinct. Check who should see content before publishing or sharing it.',
    audience: 'Content owners, editors, reviewers and admins',
    startHere: 'Before editing, decide whether the information belongs on a public page, a private account record or a restricted participant resource.',
    steps: {
      classify: step([0, 0], 'Decide what may be shared', 'Content owner · privacy officer', 'Confirm facts and consent. Public content may go to Page content; receipts, health, contact and emergency information stay in their authorized workflows.', { kind: 'decision' }),
      draft: step([0, 1], 'Edit and publish public content', 'BOT · ExeCom · TCom · admin', 'Choose the destination page, edit, then Publish: it is the only way to save. A published page is edited in place. Unpublish asks first, then takes it off the site without deleting it.', { link: { to: '/content', label: 'Page content' } }),
      private: step([1, 1], 'Keep private material restricted', 'Registrant · authorized officers', 'Open documents while signed in with the right access. Do not forward receipts, medical information or a confidential roster as a public link or manifest. Route privacy concerns and requests to the privacy contact.', { link: { to: '/privacy', label: 'Privacy notice' } }),
      publish: step([0, 2], 'Publish and check the destination', 'Reviewer · admin', 'Check the public page after publishing. Media and album visibility differ: an anyone-with-link album is public to anyone who has the link. Respect opt-outs and use an MMS-owned album.'),
      announce: step([0, 3], 'Choose the right update channel', 'Admin · site', 'Announcements appear on Home. The first eligible listing of a climb or merch item can generate an announcement; a later edit is not a new launch. Use published release notes for site changes under What’s new.'),
      verify: step([1, 4], 'Review coverage and fix errors', 'Admin', 'Use the Site map to check missing or sample copy, and the Audit log for recorded changes. Correct the source record. If data access or retention needs clarification, escalate rather than making a private record public.', { link: { to: '/admin/sitemap', label: 'Site map' } }),
    },
    connections: [['classify', 'draft', 'Public'], ['classify', 'private', 'Restricted'], ['draft', 'publish'], ['publish', 'announce'], ['announce', 'verify'], ['private', 'verify', 'Handle concerns']],
  }),
  releases: workflow({
    id: 'releases', title: 'Site releases',
    intro: 'Publishing an event or article is a site content change. Releasing code, rules or an environment change is a separate owner-led process.',
    audience: 'Developers, reviewers and the release owner',
    startHere: 'If you are changing site code, follow the feature-branch, pull-request and preview path. Production requires human review and owner approval; never test real registrations or data in production.',
    steps: {
      change: step([1, 0], 'Check the change before review', 'Developer', 'Work on a feature or fix branch. Use local test data or emulators. Open a pull request to development with validation evidence; Quality Gates and human review protect the branch.'),
      preview: step([1, 1], 'Verify preview', 'Reviewer · officer', 'After integration to development, preview is deployed automatically. Preview can read live data but writes are disabled. Deploy builds enable climb registration; local and test builds leave it off unless configured. Use emulators to test registration and payment writes.'),
      promote: step([1, 2], 'Review the draft release PR', 'Release reviewer', 'A successful preview deploy opens or updates the development-to-main release path. A skipped deployment does not open a release PR. Required checks and human review still apply.'),
      approve: step([1, 3], 'Approve and verify production', 'Owner · release reviewer', 'Production requires environment approval. Check the published site and the relevant signed-in journeys. Backend rules and functions require their own release checks and coordinated rollout.'),
      recover: step([1, 4], 'Respond to release or access issues', 'Owner · maintainers', 'Use Insights and release evidence to investigate. Follow the deployment and privacy runbooks, including the approved recovery path; do not work around account, environment or access controls.', { link: { to: '/admin/insights', label: 'Insights' } }),
    },
    connections: [['change', 'preview'], ['preview', 'promote', 'Preview succeeded'], ['promote', 'approve', 'Human review'], ['approve', 'recover', 'If needed']],
  }),
};
