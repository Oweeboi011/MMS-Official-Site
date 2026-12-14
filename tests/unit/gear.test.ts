import { canSeeGear, gearSpec, heldCount } from '../../src/frontend/data/gear';
import { listColumns, toForm, validate } from '../../src/frontend/data/siteSchemas';

const doc = { name: 'Tent 4p', total: 3, holders: [{ name: 'Ana', qty: '2' }] };
const form = (holders: unknown[], total = '3') => ({ ...toForm(gearSpec, doc), total, holders: JSON.stringify(holders) });

describe('club gear', () => {
  it('is for officers only', () => {
    expect(canSeeGear({ role: 'member', groups: ['tcom'] })).toBe(true);
    expect(canSeeGear({ role: 'member', groups: [] })).toBe(false);
  });

  it('lists owned, out, in storage and holders', () => {
    expect(heldCount(doc)).toBe(2);
    expect(listColumns(gearSpec).map((c) => c.get(doc))).toEqual(['Tent 4p', '3', '2', '1', 'Ana (2)']);
  });

  it('rejects bad counts and more held than owned', () => {
    expect(validate(gearSpec, form([{ name: 'Ana', qty: '3', note: '' }]))).toBeNull();
    expect(validate(gearSpec, form([{ name: 'Ana', qty: '0', note: '' }]))).toMatch(/whole number/);
    expect(validate(gearSpec, form([{ name: 'Ana', qty: 'two', note: '' }]))).toMatch(/whole number/);
    expect(validate(gearSpec, form([{ name: 'Ana', qty: '2', note: '' }, { name: 'Ben', qty: '2', note: '' }]))).toMatch(/Holders have 4/);
    expect(validate(gearSpec, form(Array.from({ length: 51 }, () => ({ name: 'A', qty: '1', note: '' })), '999'))).toMatch(/at most 50/);
  });
});
