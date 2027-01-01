import { canSeeGear, dueText, gearCsv, gearHeldBy, gearSpec, gearSummary, heldCount, holdersByPerson, overdueGear } from '../../src/frontend/data/gear';
import { listColumns, toForm, validate } from '../../src/frontend/data/siteSchemas';

const doc = { name: 'Tent 4p', total: 3, holders: [{ uid: 'u1', name: 'Ana', qty: '2' }] };
const form = (holders: unknown[], total = '3') => ({ ...toForm(gearSpec, doc), total, holders: JSON.stringify(holders) });

describe('MMS gear', () => {
  it('is for officers only', () => {
    expect(canSeeGear({ role: 'member', groups: ['tcom'] })).toBe(true);
    expect(canSeeGear({ role: 'member', groups: [] })).toBe(false);
  });

  it('lists owned, out, in storage and holders', () => {
    expect(heldCount(doc)).toBe(2);
    expect(listColumns(gearSpec).map((c) => c.get(doc))).toEqual(['Tent 4p', '', '3', '2', '1', 'Ana (2)', '', '', '']);
  });

  it('needs an account per holder, and rejects bad counts and more held than owned', () => {
    expect(validate(gearSpec, form([{ uid: 'u1', name: 'Ana', qty: '3', note: '' }]))).toBeNull();
    expect(validate(gearSpec, form([{ uid: '', name: 'Deleted account', qty: '1', note: '' }]))).toBeNull();
    expect(validate(gearSpec, form([{ uid: '', name: 'Ana', qty: '1', note: '' }]))).toMatch(/Held by \(account\) is required/);
    expect(validate(gearSpec, form([{ uid: 'u1', name: 'Ana', qty: '0', note: '' }]))).toMatch(/whole number/);
    expect(validate(gearSpec, form([{ uid: 'u1', name: 'Ana', qty: 'two', note: '' }]))).toMatch(/whole number/);
    expect(validate(gearSpec, form([{ uid: 'u1', name: 'Ana', qty: '2', note: '' }, { uid: 'u2', name: 'Ben', qty: '2', note: '' }]))).toMatch(/Holders have 4/);
    expect(validate(gearSpec, form(Array.from({ length: 51 }, () => ({ uid: 'u1', name: 'A', qty: '1', note: '' })), '999'))).toMatch(/at most 50/);
  });

  it('totals all gear and lists who holds what, most pieces first', () => {
    const docs = [doc, { name: 'Radio', total: 4, holders: [{ uid: 'u2', name: 'Ben', qty: '1', note: 'after Pulag' }, { uid: 'u1', name: 'Ana', qty: '1' }] }, { name: 'Rope', total: 2 }];
    expect(gearSummary(docs)).toEqual({ items: 3, owned: 9, out: 4, inStorage: 5, repair: [] });
    expect(gearSummary([...docs, { name: 'Old tent', total: 5, condition: 'retired' }, { name: 'Stove', total: 1, condition: 'repair' }])).toEqual({ items: 4, owned: 10, out: 4, inStorage: 6, repair: ['Stove'] });
    expect(holdersByPerson(docs)).toEqual([
      { name: 'Ana', pieces: 3, items: [{ gear: 'Tent 4p', qty: 2, due: '', note: '' }, { gear: 'Radio', qty: 1, due: '', note: '' }] },
      { name: 'Ben', pieces: 1, items: [{ gear: 'Radio', qty: 1, due: '', note: 'after Pulag' }] },
    ]);
    expect(gearHeldBy(docs, ['u2']).map((h) => [h.name, h.pieces])).toEqual([['Ben', 1]]);
    expect(gearCsv(docs).split(/\r?\n/)[0].replaceAll('"', '')).toMatch(/^Gear,Owned,Out,In storage,Held by,Next due back,Notes,Category,Stored at,Condition,/);
  });

  it('flags late returns from the day after the due date, longest overdue first', () => {
    const docs = [{ name: 'Tent', total: 3, holders: [{ uid: 'u1', name: 'Ana', qty: '1', due: '2027-01-09' }, { uid: 'u2', name: 'Ben', qty: '1', due: '2027-01-10' }] },
      { name: 'Rope', total: 1, holders: [{ uid: 'u2', name: 'Ben', qty: '1', due: '2027-01-05' }] }, { name: 'Radio', total: 1, holders: [{ uid: 'u1', name: 'Ana', qty: '1' }] }];
    expect(overdueGear(docs, '2027-01-10').map((i) => `${i.name} ${i.gear}`)).toEqual(['Ben Rope', 'Ana Tent']);
    expect([dueText('2027-01-10', '2027-01-10'), dueText('2027-01-10', '2027-01-11'), dueText('')]).toEqual(['Due Jan 10, 2027', 'Overdue, was due Jan 10, 2027', '']);
  });

  it('accepts a due date or none, and rejects text that is no date', () => {
    const held = (due: string) => form([{ uid: 'u1', name: 'Ana', qty: '1', due, note: '' }]);
    expect(validate(gearSpec, held('2027-01-10'))).toBeNull();
    expect(validate(gearSpec, held(''))).toBeNull();
    expect(validate(gearSpec, held('next week'))).toMatch(/Due back: pick a date/);
  });
});
