import { expenseItems } from '../../src/frontend/data/expenseRows';

describe('expense rows (Finance #12)', () => {
  it('keeps spent, budget, or both; skips blank labels', () => {
    expect(expenseItems([{ label: 'Van', amount: '3,000', budget: '2500' }, { label: 'Permit', amount: '', budget: '500', session: '' }, { label: '', amount: '9' }])).toEqual({
      items: [{ label: 'Van', amount: 3000, budget: 2500 }, { label: 'Permit', amount: 0, budget: 500 }], problem: '',
    });
  });

  it('refuses a line with neither, a negative or a malformed amount', () => {
    expect(expenseItems([{ label: 'Van', amount: '', budget: '' }]).problem).toMatch(/row 1/);
    expect(expenseItems([{ label: 'Van', amount: '-300' }]).problem).toMatch(/row 1.*positive/);
    expect(expenseItems([{ label: 'Ok', amount: '1' }, { label: 'Van', amount: '1', budget: '1.234' }]).problem).toMatch(/row 2/);
  });
});
