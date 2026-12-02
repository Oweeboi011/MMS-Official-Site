import { mountainKey } from './mountains';
import type { FormValues } from './siteSchemas';

export interface ReuseOption { from: string; value: string }

const filled = (v: unknown) => typeof v === 'string' && v !== '' && v !== '[]';

// A field's value from earlier climbs to the same mountain (newest first, as listed), each distinct value once (#590).
// Same mountain = first word of the name (as contacts); only climbs the editor lists (newest 200).
export const fromSameMountain = (key: string) => (current: FormValues, others: FormValues[]): ReuseOption[] => {
  const mountain = mountainKey(String(current.title));
  if (mountain.length < 3) return [];
  const seen = new Set([String(current[key])]);
  const before = (o: FormValues) => !current.startDate || String(o.startDate) < String(current.startDate);
  return others
    .filter((o) => mountainKey(String(o.title)) === mountain && filled(o[key]) && before(o))
    .filter((o) => !seen.has(String(o[key])) && seen.add(String(o[key])))
    .map((o) => ({ from: [o.title, o.startDate].filter(Boolean).join(' · '), value: String(o[key]) }));
};
