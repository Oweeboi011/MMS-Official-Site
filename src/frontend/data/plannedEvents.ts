// The planned (sample) calendar events in code. Own module: the sample pages stay out of the first download.
import { samplesLeft, type EventLike } from './entryBlocks';
import { subpageContent } from './subpages';

export const PLANNED_EVENTS = (subpageContent['/activities/calendar'] ?? []).flatMap((b) => (b.type === 'calendar' ? b.events : []));
export const isPlanned = (e: EventLike) => samplesLeft(PLANNED_EVENTS, [e]).length < PLANNED_EVENTS.length;
