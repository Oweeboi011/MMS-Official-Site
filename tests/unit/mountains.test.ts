import { describe, expect, it } from 'vitest';
import { climbNote, coreName, mountainBlocks, mountainRows, ratingsFrom } from '../../src/frontend/data/mountains';
import { toClimb } from '../../src/frontend/data/climbs';

const now = new Date('2026-12-01T00:00:00Z');
const climbs = [
  { id: 'a', title: 'Mt. Pulag via Ambangeg', status: 'completed', startDate: '2025-02-10' },
  { id: 'b', title: 'Pulag Akiki traverse', status: 'completed', startDate: '2023-03-01' },
  { id: 'c', title: 'Mt. Pulag via Tawangan', status: 'open', startDate: '2026-12-06' },
  { id: 'd', title: 'Mt. Pulagi', status: 'open', startDate: '2026-12-20' },
];

describe('mountains page', () => {
  it('matches climbs to a peak by its core name, whole words only', () => {
    expect(coreName('Mt. Ragang (Piapayungan)')).toBe('ragang');
    const schedule = climbs.map((d) => toClimb(d, now)!);
    expect(climbNote('Mt. Pulag', schedule)).toBe('Next: Dec 6, 2026 · Climbed 2025, 2023');
    expect(climbNote('Mt. Apo', schedule)).toBe('');
  });

  it('builds ranked rows, keeping reviewed ratings until the database has its own', () => {
    const page = {
      mountains: [
        { name: 'Mt. Pulag', rank: 3, elevationM: 2922, provinces: 'Benguet' },
        { name: 'Mt. Apo', rank: 1, elevationM: 2954, provinces: 'Davao del Sur', trailClass: '8/9' },
        { name: 'Dropped out', elevationM: 900 },
      ],
      climbs,
    };
    const rows = mountainRows(page, now, ratingsFrom([['3', 'Mt. Pulag', 'Benguet', '2,922 MASL', 'Major', '3/9 (Ambangeg) · 7/9 (Akiki)']]));
    expect(rows.map((r) => [r[0], r[1], r[3], r[5]])).toEqual([['1', 'Mt. Apo', '2,954 MASL', '8/9'], ['3', 'Mt. Pulag', '2,922 MASL', '3/9 (Ambangeg) · 7/9 (Akiki)']]);
    expect(rows[1][6]).toContain('Next: Dec 6, 2026');
  });

  it('keeps the static table when the database has no peaks yet', () => {
    const blocks = [{ type: 'table' as const, columns: ['#', 'Mountain'], rows: [['1', 'x']] }];
    expect(mountainBlocks(blocks, { mountains: [], climbs: [] }, now)).toBe(blocks);
    expect(mountainBlocks(blocks, undefined, now)).toBe(blocks); // empty collection: the loader returns []
    expect(mountainBlocks(blocks, { mountains: [{ name: 'Mt. Apo', rank: 1, elevationM: 2954 }], climbs: [] }, now)[0]).toMatchObject({ eyebrow: 'Top 1' });
  });
});
