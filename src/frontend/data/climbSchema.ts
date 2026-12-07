// Admin editor for `climbs` (old Open Climbs shape, read by data/climbs.ts). Rules: admins write, anyone reads.
import { flatCodec, groupedCodec, type Column } from './records';
import { fromSameMountain } from './climbReuse';
import { setupGaps } from './climbSetup';
import { REQUIRED_DOCS } from './requiredDocs';
import { column, dayColumn, type CollectionSpec, type Field, type FormValues } from './siteSchemas';

// Old app's shapes: fees[{label, amount, note, optional, isGuestFee}], officers[{role, name}], itinerary[{day, entries[{time, activity}]}].
const feeColumns: Column[] = [
  { key: 'label', label: 'Fee', required: true, max: 80 },
  { key: 'amount', label: 'Amount (₱ or TBA)', required: true, max: 20 },
  { key: 'note', label: 'Note', max: 400 },
  { key: 'optional', label: 'Optional', kind: 'bool' },
  { key: 'isGuestFee', label: 'Guest fee', kind: 'bool' },
];
const noticeColumns: Column[] = [
  { key: 'message', label: 'Announcement', required: true, max: 6000 },
  { key: 'pinned', label: 'Pinned', kind: 'bool' },
];
const OFFICER_ROLES = ['Senior Team Leader', 'Team Leader', 'Assistant Team Leader', 'Scribe', 'Off-Site Monitoring'] as const;
const officerColumns: Column[] = [
  { key: 'role', label: 'Role', kind: 'select', required: true, options: OFFICER_ROLES },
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

function check(v: FormValues): string | null {
  const rating = String(v.difficulty ?? '').trim();
  if (rating && !/^[1-9]\/9$/.test(rating)) return 'Difficulty: write it as N/9, e.g. 4/9.';
  if (v.endDate && v.startDate && String(v.endDate) < String(v.startDate)) return 'End date is before the start date.';
  return null;
}

export const climbsSpec: CollectionSpec = {
  id: 'climbs', label: 'Climbs', titleField: 'title', check,
  orderBy: { field: 'startDate', desc: true },
  todo: setupGaps,
  rowLink: (id) => ({ to: `/admin/climbs/${id}`, label: 'Registrations, payments, CSV →' }),
  columns: [dayColumn('Date', 'startDate'), column('Climb', 'title'), column('Type', 'type'), column('Status', 'status'), column('Slots', 'maxParticipants')],
  fields: [
    { key: 'poster', label: 'Poster (climb page and calendar)', kind: 'link', upload: 'poster' },
    { key: 'title', label: 'Climb name (e.g. Bakun Trilogy)', kind: 'text', required: true, max: 200, section: 'Basics' },
    { key: 'location', label: 'Location (town, province)', kind: 'text', required: true, max: 200, hint: 'Also used to find the weather forecast.' },
    { key: 'type', label: 'Type', kind: 'select', required: true, options: ['minor', 'major', 'special', 'training'], hint: 'Training: a BMCM climb for MMS members only. Listed on the BMCM page, not Open Climbs.' },
    { key: 'status', label: 'Status', kind: 'select', required: true, options: ['draft', 'open', 'closed', 'completed', 'cancelled'], hint: 'Draft = hidden from the public. Cancelled = hidden from lists; its link explains.' },
    { key: 'cancellationStatus', label: 'Postponed?', kind: 'select', options: ['postponed'], hint: 'Pick "postponed" to tag it; clear when new dates are set.' },
    { key: 'maxParticipants', label: 'Slots', kind: 'int', range: [1, 500] },
    { key: 'startDate', label: 'Start date', kind: 'date', required: true, section: 'Dates' },
    { key: 'endDate', label: 'End date (multi-day)', kind: 'date' },
    { key: 'dateLabel', label: 'Date label override (e.g. "Nov 20–22")', kind: 'text', max: 60 },
    { key: 'peaksFormat', label: 'Peaks', kind: 'select', options: PEAKS, section: 'Mountains and route', hint: 'How many summits this climb covers.' },
    { key: 'trailRoute', label: 'Route', kind: 'select', options: ROUTES, hint: 'Backtrail: down the same trail. Traverse: down another side.' },
    { key: 'mountains', label: 'Mountains on this climb', kind: 'records', columns: mountainColumns, codec: flatCodec(mountainColumns), cards: true, hint: 'One card per summit, in climbing order, with its own stats. Leave empty for a single peak named in the title; the fields below are for the whole climb.' },
    { key: 'elevation', label: 'Highest elevation (m)', kind: 'int', range: [0, 9000] },
    { key: 'difficulty', label: 'Difficulty (N/9)', kind: 'text', max: 4 },
    { key: 'trailClass', label: 'Trail class (1–6)', kind: 'int', range: [1, 6] },
    { key: 'jumpOff', label: 'Jump-off', kind: 'text', max: 200 },
    { key: 'jumpOffElevation', label: 'Jump-off elevation (m)', kind: 'int', range: [0, 9000] },
    { key: 'distanceToSummit', label: 'Jump-off to peak (e.g. 6 km)', kind: 'text', max: 160 },
    { key: 'roundTripDistance', label: 'Round trip (e.g. 12 km)', kind: 'text', max: 160 },
    { key: 'elevationGain', label: 'Elevation gain (e.g. 900 m)', kind: 'text', max: 40 },
    { key: 'recommendedDays', label: 'Recommended (e.g. 2 days)', kind: 'text', max: 40 },
    { key: 'itinerary', label: 'Days and activities', kind: 'records', columns: itineraryColumns, codec: groupedCodec('day', 'entries', itineraryColumns), groupBy: 'day', section: 'Itinerary', reuse: fromSameMountain('itinerary'), hint: 'Add a day, then its activities in order. Rename a day in its heading.' },
    { key: 'courseDetails', label: 'What trainees will do', kind: 'longText', rich: true, max: 4000, section: 'Training (BMCM)', hint: 'Training climbs only: lessons and activities on this climb. Use the toolbar for bold, italic, lists and links.' },
    { key: 'traineeExpectations', label: 'What is expected of trainees', kind: 'longText', rich: true, max: 4000, hint: 'Training climbs only: requirements, conduct, gear checks, what they must complete.' },
    { key: 'description', label: 'About the climb', kind: 'longText', max: 4000, section: 'About and photos' },
    { key: 'features', label: 'Features', kind: 'text', max: 600 },
    { key: 'trailImages', label: 'Photos', kind: 'lines', linesAreLinks: true, max: 1000, upload: 'photos', hint: 'Upload several at once, or paste https:// links, one per line.' },
    { key: 'waterSourceNote', label: 'Water source note', kind: 'longText', max: 500, section: 'Preparation' },
    { key: 'thingsToBring', label: 'Things to bring (one per line; blank = default list)', kind: 'lines', max: 300 },
    ...REQUIRED_DOCS.flatMap((t, i): Field[] => [
      { key: t.requiresField, label: `Require: ${t.label}`, kind: 'bool', ...(i === 0 && { section: 'Required documents' }) },
      { key: t.sampleUrlField, label: `${t.label}: template / sample link`, kind: 'link' },
    ]),
    { key: 'officers', label: 'Climb officers (shown on the climb page)', kind: 'records', columns: officerColumns, codec: flatCodec(officerColumns), section: 'Climb officers' },
    { key: 'fees', label: 'Fees', kind: 'records', columns: feeColumns, codec: flatCodec(feeColumns), section: 'Fees and payment', hint: 'Amount in pesos, or TBA. Guest fee: charged to guests only, never members.' },
    { key: 'pickupPoints', label: 'Transport pickup points (one per line, e.g. Cubao)', kind: 'lines', max: 80, hint: 'Only when a fee with "transport" in its name is sold. Assign riders under Registrations.' },
    { key: 'gcashName', label: 'GCash account name (MMS account only)', kind: 'text', max: 120, hint: 'Never a personal wallet (open item 23).' },
    { key: 'gcashNumber', label: 'GCash number', kind: 'text', max: 20 },
    { key: 'gcashQrUrl', label: 'GCash / QR Ph code', kind: 'link', upload: 'qr', hint: 'Upload the QR image, or paste its link.' },
    { key: 'announcements', label: 'Climb announcements (shown on the climb page)', kind: 'records', columns: noticeColumns, codec: flatCodec(noticeColumns), section: 'Announcements', hint: 'Tick Pinned for reminders that stay on top. **bold** allowed.' },
    { key: 'trailMaps', label: 'Trail routes (maps)', kind: 'records', columns: routeColumns, codec: flatCodec(routeColumns), section: 'Maps', hint: 'One row per route; the first is shown first. Replaces the single links below.' },
    { key: 'googleMapsUrl', label: 'Google Maps link (single route, older climbs)', kind: 'link' },
    { key: 'allTrailsUrl', label: 'AllTrails link (single route)', kind: 'link' },
    { key: 'komootUrl', label: 'Komoot link (single route)', kind: 'link' },
    { key: 'donationDrive.enabled', label: 'Outreach donation drive on', kind: 'bool', section: 'Outreach donation drive' },
    { key: 'donationDrive.beneficiary', label: 'Drive beneficiary (school, community…)', kind: 'text', max: 200 },
    { key: 'donationDrive.description', label: 'Drive description', kind: 'longText', max: 1000 },
    { key: 'donationDrive.suggestedItems', label: 'Items needed (one per line)', kind: 'longText', max: 2000 },
  ],
};
