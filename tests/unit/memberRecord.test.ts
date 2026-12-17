import { describe, expect, it } from 'vitest';
import { climbStats, roleLabel } from '../../src/frontend/data/memberRecord';
import { toMyClimb } from '../../src/frontend/data/myClimbs';

describe('member record', () => {
  it('counts joined, open, cancelled and no-show climbs and the total paid', () => {
    const rows = [
      toMyClimb('a', { status: 'confirmed', amountPaid: 1500 }),
      toMyClimb('b', { status: 'confirmed', noShow: true, amountPaid: 800 }),
      toMyClimb('c', { status: 'waitlisted' }),
      toMyClimb('d', { status: 'pending' }),
      toMyClimb('e', { status: 'cancelled' }),
    ];
    expect(climbStats(rows)).toEqual({ joined: 1, open: 2, cancelled: 1, noShows: 1, paid: 2300 });
  });

  it('names the site role and officer groups', () => {
    expect(roleLabel('member', [])).toBe('Standard');
    expect(roleLabel('admin', ['execom', 'bot'])).toBe('Admin · BOT · ExeCom');
    expect(roleLabel('contributor', [])).toBe('Contributor');
  });
});
