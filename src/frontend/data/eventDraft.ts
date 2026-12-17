import { FIELDS } from './contentEntries';
import type { EventLike } from './entryBlocks';

// "Edit event" on a sample event: a new calendar entry filled in from it. Only known fields, cut to their limits.
const KIND_KEY: Record<string, string> = { climb: 'climb', 'open climb': 'climb', training: 'training', organization: 'event', outreach: 'outreach', conservation: 'conservation', special: 'special' };

export function eventDraft(e: EventLike): { page: 'calendar'; title: string; data: Record<string, string> } {
  const given: Record<string, string | undefined> = { date: e.start, endDate: e.end, place: e.detail, kind: KIND_KEY[(e.kind ?? '').toLowerCase()], details: e.details, url: e.url, poster: e.poster, course: e.course, activities: e.activities, expectations: e.expectations, needs: e.needs, agenda: e.agenda, speakers: e.speakers, required: e.required ? '1' : undefined, hike: e.hike ? '1' : undefined, officers: e.officers, itinerary: e.itinerary };
  const data: Record<string, string> = {};
  for (const f of FIELDS.calendar) {
    const v = given[f.key];
    if (v && (f.type !== 'records' || v.length <= f.max)) data[f.key] = v.slice(0, f.max); // cut JSON is no JSON
  }
  return { page: 'calendar', title: e.title.slice(0, 200), data };
}
