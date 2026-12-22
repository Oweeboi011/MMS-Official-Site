import { describe, expect, it } from 'vitest';
import { DIRECTORY_ID, groupByRole, changeContact, keyOf, linkLabel, earlierContacts, toSheet, contactDirectory, contactsCsv, filterContacts } from '../../src/frontend/data/climbContacts';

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

describe('contacts page', () => {
  const a = { climbId: 'c1', title: 'Mt Pulag', rows: [{ role: 'Guide', name: 'Ana', mobile: '0917 111 2222', notes: '' }, { role: 'Transport', name: 'Ben Van', mobile: '', notes: '=rate 3000' }] };
  const b = { climbId: 'c2', title: 'Mt Ulap', rows: [{ role: 'Guide', name: 'ana', mobile: '09171112222', notes: 'Rate 1500' }] };
  it('lists each contact once, with every climb that listed them', () => {
    const rows = contactDirectory([a, b]);
    expect(rows.map((r) => r.name)).toEqual(['Ana', 'Ben Van']);
    expect(rows[0]).toMatchObject({ notes: 'Rate 1500', climbs: [{ climbId: 'c1', title: 'Mt Pulag' }, { climbId: 'c2', title: 'Mt Ulap' }] });
  });
  it('filters by text (name, number, notes, climb) and role', () => {
    const rows = contactDirectory([a, b]);
    expect(filterContacts(rows, 'ulap', '').map((r) => r.name)).toEqual(['Ana']);
    expect(filterContacts(rows, '', 'Transport').map((r) => r.name)).toEqual(['Ben Van']);
    expect(filterContacts(rows, 'zzz', '')).toEqual([]);
  });
  it('exports CSV with formulas defused', () => {
    const lines = contactsCsv(contactDirectory([a, b])).split('\r\n');
    expect(lines[0]).toBe('"Role","Name","Mobile","Mountain / place","Notes","Climbs"');
    expect(lines[1]).toBe('"Guide","Ana","0917 111 2222","","Rate 1500","Mt Pulag; Mt Ulap"');
    expect(lines[2]).toContain('"\'=rate 3000"');
  });
});

describe('reference contacts (Contacts page)', () => {
  const dir = { climbId: DIRECTORY_ID, title: 'Contacts page', rows: [{ role: 'Tourism / LGU office', name: 'Kabayan MTO', mobile: '', place: 'Mt. Pulag', notes: '' }, { role: 'Guide', name: 'Far', mobile: '', place: 'Mt. Apo', notes: '' }] };
  it('suggests reference contacts for a climb to the same place', () => {
    expect(earlierContacts([dir], 'c9', 'Mt. Pulag Akiki Trail', []).map((x) => [x.from, x.row.name])).toEqual([['Contacts page', 'Kabayan MTO']]);
  });
  it('lists them with no climbs and their place', () => {
    const [far, mto] = contactDirectory([dir]);
    expect(mto).toMatchObject({ name: 'Kabayan MTO', place: 'Mt. Pulag', climbs: [] });
    expect(far.climbs).toEqual([]);
    expect(filterContacts([far, mto], 'pulag', '')).toEqual([mto]);
  });
});

it('labels a link contact by its address', () => {
  expect(linkLabel('https://www.facebook.com/mark.dadyaas.9#')).toBe('facebook.com/mark.dadyaas.9');
});

describe('editing a contact everywhere', () => {
  const ana = { role: 'Guide', name: 'Ana', mobile: '0917 111', notes: '', place: '' };
  const sheets = [
    { climbId: 'c1', title: 'Mt Pulag', rows: [ana, { role: 'Transport', name: 'Van', mobile: '', notes: '', place: '' }] },
    { climbId: DIRECTORY_ID, title: 'Contacts page', rows: [{ ...ana, mobile: '0917111' }] },
    { climbId: 'c2', title: 'Mt Ulap', rows: [{ role: 'Guide', name: 'Ben', mobile: '', notes: '', place: '' }] },
  ];
  it('edits every sheet that holds the same name and number, and only those', () => {
    const out = changeContact(sheets, keyOf(ana), { role: 'Porter', name: 'Ana Cruz', mobile: '0917 111', place: 'Pulag', notes: 'ok' });
    expect(out.map((s) => s.climbId)).toEqual(['c1', DIRECTORY_ID]);
    expect(out[0].rows.map((r) => r.name)).toEqual(['Ana Cruz', 'Van']);
    expect(out[1].rows[0]).toMatchObject({ role: 'Porter', place: 'Pulag' });
  });
  it('deletes it everywhere', () => {
    const out = changeContact(sheets, keyOf(ana), null);
    expect(out.map((s) => s.rows.map((r) => r.name))).toEqual([['Van'], []]);
  });
});

it('groups contacts by role in the role list order, unknown roles under Other', () => {
  const e = (name: string, role: string) => ({ key: name, name, role, mobile: '', place: '', notes: '', climbs: [] });
  expect(groupByRole([e('Van', 'Transport'), e('Ana', 'Guide'), e('X', 'Mystery'), e('MTO', 'Tourism / LGU office')]).map((g) => [g.role, g.items.map((i) => i.name)]))
    .toEqual([['Guide', ['Ana']], ['Tourism / LGU office', ['MTO']], ['Transport', ['Van']], ['Other', ['X']]]);
});
