import { canSeeGear, gearCsv, gearSpec, gearSummary, heldCount, holdersByPerson } from '../../src/frontend/data/gear';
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
    expect(listColumns(gearSpec).map((c) => c.get(doc))).toEqual(['Tent 4p', '3', '2', '1', 'Ana (2)']);
  });

  it('needs an account per holder, and rejects bad counts and more held than owned', () => {
    expect(validate(gearSpec, form([{ uid: 'u1', name: 'Ana', qty: '3', note: '' }]))).toBeNull();
    expect(validate(gearSpec, form([{ uid: '', name: 'Ana', qty: '1', note: '' }]))).toMatch(/Held by \(account\) is required/);
    expect(validate(gearSpec, form([{ uid: 'u1', name: 'Ana', qty: '0', note: '' }]))).toMatch(/whole number/);
    expect(validate(gearSpec, form([{ uid: 'u1', name: 'Ana', qty: 'two', note: '' }]))).toMatch(/whole number/);
    expect(validate(gearSpec, form([{ uid: 'u1', name: 'Ana', qty: '2', note: '' }, { uid: 'u2', name: 'Ben', qty: '2', note: '' }]))).toMatch(/Holders have 4/);
    expect(validate(gearSpec, form(Array.from({ length: 51 }, () => ({ uid: 'u1', name: 'A', qty: '1', note: '' })), '999'))).toMatch(/at most 50/);
  });

  it('totals all gear and lists who holds what, most pieces first', () => {
    const docs = [doc, { name: 'Radio', total: 4, holders: [{ uid: 'u2', name: 'Ben', qty: '1', note: 'after Pulag' }, { uid: 'u1', name: 'Ana', qty: '1' }] }, { name: 'Rope', total: 2 }];
    expect(gearSummary(docs)).toEqual({ items: 3, owned: 9, out: 4, inStorage: 5 });
    expect(holdersByPerson(docs)).toEqual([
      { name: 'Ana', pieces: 3, items: [{ gear: 'Tent 4p', qty: 2, note: '' }, { gear: 'Radio', qty: 1, note: '' }] },
      { name: 'Ben', pieces: 1, items: [{ gear: 'Radio', qty: 1, note: 'after Pulag' }] },
    ]);
    expect(gearCsv(docs).split(/\r?\n/)[0].replaceAll('"', '')).toBe('Gear,Owned,Out,In storage,Held by,Notes');
  });
});
