import { FIELDS } from './contentEntries';
import { eventId } from './eventRsvp';
import type { EventLike } from './entryBlocks';
import { SAMPLE_SESSION_DETAILS } from './sampleSessionDetails';

// "Edit event" on a sample event: a new calendar entry filled in from its known fields, plus the planned BMCM
// session's sample plan and notes for the training team to correct.
const KIND_KEY: Record<string, string> = { climb: 'climb', 'open climb': 'climb', training: 'training', organization: 'event', outreach: 'outreach', conservation: 'conservation', special: 'special' };

const SAMPLE_KEYS = ['activities', 'expectations', 'needs', 'itinerary'] as const;
function withSample(e: EventLike): EventLike {
  const sample = e.course === 'bmcm' ? SAMPLE_SESSION_DETAILS[e.title] : undefined;
  if (!sample) return e;
  const out = { ...e };
  for (const k of SAMPLE_KEYS) out[k] = e[k] || sample[k];
  return out;
}

export function eventDraft(given: EventLike): { page: 'calendar'; title: string; data: Record<string, string> } {
  const e = withSample(given);
  const fields: Record<string, string | undefined> = { date: e.start, endDate: e.end, place: e.detail, kind: KIND_KEY[(e.kind ?? '').toLowerCase()], details: e.details, url: e.url, poster: e.poster, course: e.course, trainingRecordId: e.trainingRecordId, bmcProper: e.bmcProper ? '1' : undefined, activities: e.activities, expectations: e.expectations, needs: e.needs, agenda: e.agenda, speakers: e.speakers, required: e.required ? '1' : undefined, hike: e.hike ? '1' : undefined, officers: e.officers, itinerary: e.itinerary, fees: e.fees, team: e.team, photos: e.photos };
  const data: Record<string, string> = {};
  for (const f of FIELDS.calendar) {
    const v = fields[f.key];
    if (v) data[f.key] = v;
  }
  if (e.start && e.title) data.rosterId = eventId(e);
  return { page: 'calendar', title: e.title, data };
}
