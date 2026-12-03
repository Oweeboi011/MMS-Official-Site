import { describe, expect, it } from 'vitest';
import { fromSameMountain } from '../../src/frontend/data/climbReuse';

const days = (d: string) => JSON.stringify([{ day: d, time: '05:00', activity: 'Start' }]);
const reuse = fromSameMountain('itinerary');

describe('fromSameMountain (#590)', () => {
  const others = [
    { title: 'Mt. Pulag via Akiki', startDate: '2026-02-01', itinerary: days('Day 1') },
    { title: 'Pulag Ambangeg', startDate: '2025-11-10', itinerary: days('Day 1') }, // same as above: once
    { title: 'Mt. Pulag (Tawangan)', startDate: '2025-03-01', itinerary: days('Day 0') },
    { title: 'Mt. Pulag', startDate: '2024-01-01', itinerary: '[]' }, // empty: skipped
    { title: 'Mt. Apo', startDate: '2026-01-01', itinerary: days('Apo') },
  ];

  it('offers other climbs to the same mountain, each itinerary once, with title and date', () => {
    expect(reuse({ title: 'Mt. Pulag Ambangeg', itinerary: '[]' }, others)).toEqual([
      { from: 'Mt. Pulag via Akiki · 2026-02-01', value: days('Day 1') },
      { from: 'Mt. Pulag (Tawangan) · 2025-03-01', value: days('Day 0') },
    ]);
  });

  it('skips the itinerary already in the form, and titles too short to match', () => {
    expect(reuse({ title: 'Mt. Pulag', itinerary: days('Day 1') }, others).map((o) => o.from)).toEqual(['Mt. Pulag (Tawangan) · 2025-03-01']);
    expect(reuse({ title: 'Mt.', itinerary: '' }, others)).toEqual([]);
  });

  it('offers only climbs before this one when it has a date', () => {
    expect(reuse({ title: 'Mt. Pulag', startDate: '2026-01-01', itinerary: '' }, others).map((o) => o.from)).toEqual(['Pulag Ambangeg · 2025-11-10', 'Mt. Pulag (Tawangan) · 2025-03-01']);
  });
});
