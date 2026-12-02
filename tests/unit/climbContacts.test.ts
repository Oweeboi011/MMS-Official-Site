import { describe, expect, it } from 'vitest';
import { earlierContacts, toSheet } from '../../src/frontend/data/climbContacts';

const guide = { role: 'Guide', name: 'Ka Ben', mobile: '0917 111 2222', notes: '₱1,500/day' };
const sheets = [
  toSheet('a', { title: 'Mt. Pulag via Ambangeg', contacts: [guide, { role: 'Transport', name: 'Van Joe', mobile: '0918', notes: '' }] }),
  toSheet('b', { title: 'Mt. Pulag Akiki trail', contacts: [{ ...guide, mobile: '09171112222' }] }),
  toSheet('c', { title: 'Mt. Apo', contacts: [{ role: 'Guide', name: 'Ka Lito', mobile: '', notes: '' }] }),
];

describe('climb contacts', () => {
  it('suggests contacts from earlier climbs to the same mountain, each person once', () => {
    const got = earlierContacts(sheets, 'new', 'Mt. Pulag Dec 2027', []);
    expect(got.map((g) => g.row.name)).toEqual(['Ka Ben', 'Van Joe']);
    expect(got[0].from).toBe('Mt. Pulag via Ambangeg');
  });

  it('skips people already on this climb and this climb itself', () => {
    expect(earlierContacts(sheets, 'a', 'Mt. Pulag via Ambangeg', [{ ...guide }]).map((g) => g.row.name)).toEqual([]);
  });

  it('suggests nothing for an unrelated mountain', () => {
    expect(earlierContacts(sheets, 'new', 'Mt. Ulap', [])).toEqual([]);
  });
});
