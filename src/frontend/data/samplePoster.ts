import { asset } from '../lib/asset';

// MMS "Upcoming event, details to follow" poster, shown until an event gets its own.
export const SAMPLE_POSTER = '/images/sample-poster.webp';

export const eventImage = (e: { poster?: string }) => e.poster || asset(SAMPLE_POSTER);
