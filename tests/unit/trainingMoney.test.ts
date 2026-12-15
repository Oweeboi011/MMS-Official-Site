import { describe, expect, it } from 'vitest';
import { expensesBySession } from '../../src/frontend/data/adminRegistrations';
import { feeItemsFromDoc } from '../../src/frontend/data/feeModel';

describe('training batch money (ADR 0020)', () => {
  it('reads a fee line’s training session, blank = the course fee', () => {
    const [course, rope] = feeItemsFromDoc([{ label: 'BMCM course fee', amount: '3500' }, { label: 'Rope work kit', amount: '300', optional: true, session: ' Session 3: Rope work ' }]);
    expect(course.session).toBeUndefined();
    expect(rope).toMatchObject({ optional: true, session: 'Session 3: Rope work' });
  });

  it('subtotals expenses per session, untagged as the whole course; nothing when none is tagged', () => {
    expect(expensesBySession([{ label: 'Van', amount: 2000 }])).toEqual([]);
    expect(expensesBySession([
      { label: 'Venue', amount: 1500 }, { label: 'Speaker', amount: 1000, session: 'Session 1' }, { label: 'Snacks', amount: 500, session: 'Session 1' },
    ])).toEqual([{ session: 'Whole course', total: 1500 }, { session: 'Session 1', total: 1500 }]);
  });
});
