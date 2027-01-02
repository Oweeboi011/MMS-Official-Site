// Admin editor for `climbs` (old Open Climbs shape, read by data/climbs.ts). Rules: admins write, anyone reads.
import { flatCodec, groupedCodec, rowsFromForm, type Column } from './records';
import { sponsorFields } from './feeModel';
import { fromSameMountain } from './climbReuse';
import { setupGaps } from './climbSetup';
import { intakeFields, intakeKeys, intakeProblem } from './trainingIntake';
import { REQUIRED_DOCS } from './requiredDocs';
import { privateDetailIn } from './publicText';
import { OFFICER_ROLES, TRAINING_STAFF_ROLES } from './recordColumns';
import { column, dayColumn, type CollectionSpec, type Field, type FormValues } from './siteSchemas';

// Old app's shapes: fees[{label, amount, note, optional, isGuestFee}], officers[{role, name}], itinerary[{day, entries[{time, activity}]}].
const feeColumns: Column[] = [
  { key: 'label', label: 'Fee', required: true, max: 80 },
  { key: 'amount', label: 'Amount (₱ or TBA)', required: true, max: 20 },
  { key: 'note', label: 'Note', max: 400 },
  { key: 'optional', label: 'Optional', kind: 'bool' },
  { key: 'isGuestFee', label: 'Guest fee', kind: 'bool' },
  { key: 'shareable', label: 'Shared unit', kind: 'bool' },
  { key: 'guestFreeUpToAge', label: 'Guests free up to age', max: 3 },
  { key: 'requiresMedCert', label: 'Climbing fee (med cert)', kind: 'bool' },
  { key: 'traineesOnly', label: 'Trainees only (Training)', kind: 'bool' },
  { key: 'speakersPay', label: 'Speakers pay (Training)', kind: 'bool' },
  { key: 'sponsorTrainees', label: 'Sponsored for trainees (Training)', kind: 'bool' },
  { key: 'sponsorSpeakers', label: 'Sponsored for speakers (Training)', kind: 'bool' },
  { key: 'sponsorTcom', label: 'Sponsored for TCom (Training)', kind: 'bool' },
  { key: 'sponsorExecom', label: 'Sponsored for ExeCom (Training)', kind: 'bool' },
  { key: 'sponsoredBy', label: 'Sponsored by (e.g. MMS funds) (Training)', max: 80 },
  { key: 'mmsIncome', label: 'MMS income (e.g. new member registration fee)', kind: 'bool' },
  { key: 'session', label: 'Training session (trainings only)', max: 80 },
];
const noticeColumns: Column[] = [
  { key: 'message', label: 'Announcement', required: true, max: 6000 },
  { key: 'pinned', label: 'Pinned', kind: 'bool' },
];
const officerColumns: Column[] = [
  { key: 'role', label: 'Role', kind: 'select', required: true, options: [...OFFICER_ROLES, ...TRAINING_STAFF_ROLES] },
  { key: 'uid', label: 'Account (fills the name, shows their photo)', kind: 'account', fills: 'name' },
  { key: 'name', label: 'Name', required: true, max: 120 },
];
const itineraryColumns: Column[] = [
  { key: 'day', label: 'Day', required: true, max: 120 },
  { key: 'time', label: 'Time', max: 20 },
  { key: 'activity', label: 'Activity', required: true, max: 200 },
];
const routeColumns: Column[] = [
  { key: 'label', label: 'Route name', max: 60 },
  { key: 'allTrailsUrl', label: 'AllTrails link', kind: 'link', max: 500 },
  { key: 'komootUrl', label: 'Komoot link', kind: 'link', max: 500 },
  { key: 'googleMapsUrl', label: 'Google Maps link', kind: 'link', max: 500 },
];

// Multi-peak climbs (trilogy, circuit) and how the trail runs.
const PEAKS = ['Single peak', 'Twin peaks', 'Trilogy', 'Circuit (4+ peaks)'] as const;
const ROUTES = ['Backtrail', 'Traverse', 'Loop'] as const;
// Per-summit stats, same wording as the climb's own; free text so "7/9 (conservative)" or "3.5–6 hours" fit.
const mountainColumns: Column[] = [
  { key: 'name', label: 'Mountain', required: true, max: 80 },
  { key: 'elevation', label: 'Highest elevation (e.g. 1,943 MASL)', max: 40 },
  { key: 'difficulty', label: 'Difficulty (e.g. 7/9)', max: 60 },
  { key: 'trailClass', label: 'Trail class (e.g. 1–3)', max: 40 },
  { key: 'jumpOff', label: 'Jump-off', max: 120 },
  { key: 'toPeak', label: 'Jump-off to peak', max: 80 },
  { key: 'roundTrip', label: 'Round trip', max: 80 },
  { key: 'elevationGain', label: 'Elevation gain', max: 80 },
  { key: 'recommended', label: 'Recommended (e.g. 1 day)', max: 40 },
];

function dateProblem(v: FormValues): string | null {
  if (!v.startDate) {
    if (v.status !== 'planned') return 'Start date: needed unless the status is Planned (dates to follow).';
    return v.endDate ? 'Set the start date before the end date.' : null;
  }
  return v.endDate && String(v.endDate) < String(v.startDate) ? 'End date is before the start date.' : null;
}

const isTrainingClimb = (v: FormValues) => v.type === 'training';

// Only Trainings price by role and committee; elsewhere the fee would still be charged.
const sponsorProblem = (v: FormValues) => (!isTrainingClimb(v) && rowsFromForm(v.fees).some((r) => sponsorFields.some((k) => r[k] === true))
  ? 'Fees: only Trainings can have sponsored fees. Untick Sponsored for, or lower the amount.' : null);

function check(v: FormValues): string | null {
  const rating = String(v.difficulty ?? '').trim();
  if (rating && !/^[1-9]\/9$/.test(rating)) return 'Difficulty: write it as N/9, e.g. 4/9.';
  const leak = privateDetailIn(String(v.announcements ?? ''));
  if (leak) return `Announcements are public and one has ${leak}. Put meetings in "Pre-climb meetings and resources (registrants only)" and numbers in Contacts, both on the climb's Registrations page.`;
  return dateProblem(v) ?? intakeProblem(v) ?? sponsorProblem(v);
}
const driveOn = (v: FormValues) => v['donationDrive.enabled'] === true;

// One line per section, shown under its heading: what it is for and what to leave blank.
const SECTION_NOTES: Record<string, string> = {
  Basics: 'Start here. Name, place, type and who can see it. Keep Status on draft until the rest is ready.',
  Dates: 'When the climb happens. Add an end date for overnight or multi-day climbs.',
  'About and photos': 'What guests read first on the climb page: a short welcome, highlights and trail photos.',
  'Mountains and route': 'Trail facts from the Climbs Committee. Leave a field blank rather than guess.',
  Itinerary: 'The plan per day, in order. Times are optional.',
  'Training (BMCM)': 'Trainings only: who can register, what trainees learn and what is expected of them.',
  Preparation: 'Help climbers pack: water sources and what to bring.',
  'Required documents': 'Tick what registrants must upload when they sign up. Add a template so they know what to send.',
  'Fees and payment': 'What registrants pay and where. Payments go to the MMS QR (Site settings → Payment) unless this climb has its own.',
  'Climb officers': 'Who leads the climb. Pick their account so their photo and name show on the climb page.',
  Announcements: 'Updates for registrants on the climb page, newest first. Pinned ones stay on top.',
  Maps: 'Trail map links. Add one row per route.',
  'Outreach donation drive': 'Only for climbs with an outreach. Turn it on to show the drive on the climb page.',
};

export const climbsSpec: CollectionSpec = {
  id: 'climbs', label: 'Climbs', newTitle: 'New climb', titleField: 'title', check,
  orderBy: { field: 'startDate', desc: true },
  todo: setupGaps,
  sectionNotes: SECTION_NOTES,
  rowLink: (id) => ({ to: `/admin/climbs/${id}`, label: 'Registrations, payments, CSV →' }),
  columns: [dayColumn('Date', 'startDate'), column('Climb', 'title'), column('Type', 'type'), column('Status', 'status'), column('Slots', 'maxParticipants')],
  fields: [
    { key: 'title', label: 'Climb name (e.g. Bakun Trilogy)', kind: 'text', required: true, max: 200, section: 'Basics' },
    { key: 'location', label: 'Location (town, province)', kind: 'text', required: true, max: 200, hint: 'E.g. Kabayan, Benguet. Also used for the weather forecast.' },
    { key: 'type', label: 'Type', kind: 'select', required: true, options: ['minor', 'major', 'special', 'training'], hint: 'Minor: day hike. Major: overnight or harder. Special: anniversary, expedition. Training: a BMCM batch (course and session fees, expenses) or a training climb; members only, listed on the BMCM page.' },
    { key: 'status', label: 'Status', kind: 'select', required: true, options: ['draft', 'planned', 'open', 'closed', 'completed', 'cancelled'], hint: 'Draft: hidden. Planned: listed as dates to follow, no sign-ups (start date optional). Open: listed, taking sign-ups. Closed: listed, full. Completed: in the climb log. Cancelled: hidden; its link explains.' },
    { key: 'cancellationStatus', label: 'Postponed?', kind: 'select', options: ['postponed'], hint: 'Pick "postponed" to tag it; clear it once new dates are set.' },
    { key: 'maxParticipants', label: 'Slots', kind: 'int', range: [1, 500], hint: 'Most people who can register. Blank = no limit.' },
    { key: 'startDate', label: 'Start date', kind: 'date', section: 'Dates', hint: 'Needed unless the status is Planned.' },
    { key: 'endDate', label: 'End date (multi-day)', kind: 'date', hint: 'Blank for a day hike.' },
    { key: 'dateLabel', label: 'Date label override (e.g. "Nov 20–22")', kind: 'text', max: 60, hint: 'Rarely needed: replaces the dates shown, e.g. "Nov 20–22 (tentative)".' },
    { key: 'description', label: 'About the climb', kind: 'longText', max: 4000, section: 'About and photos', hint: 'A few sentences for guests: what makes this climb worth it, who it suits.' },
    { key: 'poster', label: 'Poster (climb page and calendar)', kind: 'link', upload: 'poster' },
    { key: 'features', label: 'Features', kind: 'text', max: 600, hint: 'Short highlights, comma-separated: e.g. sea of clouds, mossy forest, river crossing.' },
    { key: 'trailImages', label: 'Photos', kind: 'lines', linesAreLinks: true, max: 1000, upload: 'photos', hint: 'Upload several at once, or paste https:// links, one per line.' },
    { key: 'peaksFormat', label: 'Peaks', kind: 'select', options: PEAKS, section: 'Mountains and route', hint: 'How many summits this climb covers.' },
    { key: 'trailRoute', label: 'Route', kind: 'select', options: ROUTES, hint: 'Backtrail: down the same trail. Traverse: down another side. Loop: ends where it started.' },
    { key: 'mountains', label: 'Mountains on this climb', kind: 'records', columns: mountainColumns, codec: flatCodec(mountainColumns), cards: true, hint: 'Twin peaks, trilogies, circuits: one card per summit, in climbing order. Single peak: leave empty and fill the fields below.' },
    { key: 'elevation', label: 'Highest elevation (m)', kind: 'int', range: [0, 9000], hint: 'Metres above sea level, numbers only: e.g. 2926.' },
    { key: 'difficulty', label: 'Difficulty (N/9)', kind: 'text', max: 4, hint: 'The Pinoy Mountaineer scale: e.g. 4/9.' },
    { key: 'trailClass', label: 'Trail class (1–6)', kind: 'int', range: [1, 6] },
    { key: 'jumpOff', label: 'Jump-off', kind: 'text', max: 200, hint: 'Where the hike starts, e.g. Ranger station, Brgy. Bokod.' },
    { key: 'jumpOffElevation', label: 'Jump-off elevation (m)', kind: 'int', range: [0, 9000] },
    { key: 'distanceToSummit', label: 'Jump-off to peak (e.g. 6 km)', kind: 'text', max: 160 },
    { key: 'roundTripDistance', label: 'Round trip (e.g. 12 km)', kind: 'text', max: 160 },
    { key: 'elevationGain', label: 'Elevation gain (e.g. 900 m)', kind: 'text', max: 40 },
    { key: 'recommendedDays', label: 'Recommended (e.g. 2 days)', kind: 'text', max: 40 },
    { key: 'itinerary', label: 'Days and activities', kind: 'records', columns: itineraryColumns, codec: groupedCodec('day', 'entries', itineraryColumns), groupBy: 'day', section: 'Itinerary', reuse: fromSameMountain('itinerary'), hint: 'Add a day, then its activities in order. Rename a day in its heading. Climbed here before? Copy that itinerary below.' },
    ...intakeFields,
    { key: 'courseDetails', label: 'What trainees will do', kind: 'longText', rich: true, max: 4000, showIf: isTrainingClimb, hint: 'Lessons and activities on this climb. Use the toolbar for bold, italic, lists and links.' },
    { key: 'traineeExpectations', label: 'What is expected of trainees', kind: 'longText', rich: true, max: 4000, showIf: isTrainingClimb, hint: 'Requirements, conduct, gear checks, what they must complete.' },
    { key: 'waterSourceNote', label: 'Water source note', kind: 'longText', max: 500, section: 'Preparation', hint: 'Where climbers can refill, or "No water source: bring 3 L".' },
    { key: 'thingsToBring', label: 'Things to bring (one per line; blank = default list)', kind: 'lines', max: 300 },
    ...REQUIRED_DOCS.flatMap((t, i): Field[] => [
      { key: t.requiresField, label: `Require: ${t.label}`, kind: 'bool', ...(i === 0 && { section: 'Required documents' }) },
      { key: t.sampleUrlField, label: `${t.label}: template / sample link`, kind: 'link', showIf: (v) => v[t.requiresField] === true },
    ]),
    { key: 'fees', label: 'Fees', kind: 'records', columns: feeColumns, codec: flatCodec(feeColumns), section: 'Fees and payment', hint: 'One row per fee. Amount in pesos, or TBA. Optional: registrants choose it (e.g. transport). Guest fee: guests only, never members. Shared unit: one porter or room split by a group (Registrations page). Guests free up to age: e.g. 4 = kids 4 and under skip it. Climbing fee (med cert): when the climb needs a medical certificate, only people paying a ticked fee must attach one (none ticked = everyone). Sponsored for (trainings): those people don’t pay this fee; keep the real amount and name who covers it. Training session: on a training batch, name the session a fee is for (e.g. Session 3: Rope work) so its money shows per session; leave blank for the course fee. Training: officers listed on the record pay every line except Trainees only; speakers (role Speaker) pay only Speakers pay lines. MMS income: the organization’s own money (e.g. new members’ registration fee); guest fees count automatically. Both show on Finance.' },
    { key: 'pickupPoints', label: 'Transport pickup points (one per line, e.g. Cubao)', kind: 'lines', max: 80, hint: 'Only when a fee with "transport" in its name is sold. Assign riders under Registrations → Logistics.' },
    { key: 'gcashName', label: 'Own GCash account name (blank = MMS QR)', kind: 'text', max: 120, hint: 'Leave the three GCash fields blank to use the MMS QR (Site settings → Payment).' },
    { key: 'gcashNumber', label: 'GCash number', kind: 'text', max: 20, hint: 'E.g. 0917 123 4567. After the climb is completed or cancelled, the daily job hides all three fields from the public; registrants still see them under Pay.' },
    { key: 'gcashQrUrl', label: 'GCash / QR Ph code', kind: 'link', upload: 'qr', hint: 'Upload the QR image (JPG, PNG or WebP, under 5 MB), or paste its link, then Save. Registrants see it in My climbs → Pay; admins on the climb’s Registrations page.' },
    { key: 'officers', label: 'Climb officers (shown on the climb page)', kind: 'records', columns: officerColumns, codec: flatCodec(officerColumns), section: 'Climb officers', hint: 'One row per officer. Picking an account fills the name.' },
    { key: 'announcements', label: 'Climb announcements (shown on the climb page)', kind: 'records', columns: noticeColumns, codec: flatCodec(noticeColumns), section: 'Announcements', hint: 'Tick Pinned for reminders that stay on top. **bold** allowed.' },
    { key: 'trailMaps', label: 'Trail routes (maps)', kind: 'records', columns: routeColumns, codec: flatCodec(routeColumns), section: 'Maps', hint: 'One row per route; the first is shown first. Replaces the single links below.' },
    { key: 'googleMapsUrl', label: 'Google Maps link (single route, older climbs)', kind: 'link' },
    { key: 'allTrailsUrl', label: 'AllTrails link (single route)', kind: 'link' },
    { key: 'komootUrl', label: 'Komoot link (single route)', kind: 'link' },
    { key: 'donationDrive.enabled', label: 'Outreach donation drive on', kind: 'bool', section: 'Outreach donation drive' },
    { key: 'donationDrive.beneficiary', label: 'Drive beneficiary (school, community…)', kind: 'text', max: 200, showIf: driveOn },
    { key: 'donationDrive.description', label: 'Drive description', kind: 'longText', max: 1000, showIf: driveOn },
    { key: 'donationDrive.suggestedItems', label: 'Items needed (one per line)', kind: 'longText', max: 2000, showIf: driveOn },
  ],
};

// Contributors run climbs, but only admins and TCom decide who may enrol on a Training (rules: mayEditTrainingIntake).
const contributorClimbsSpec: CollectionSpec = { ...climbsSpec, fixed: intakeKeys };
export const climbsSpecFor = (admin: boolean) => (admin ? climbsSpec : contributorClimbsSpec);
