import { describe, expect, it } from 'vitest';
import { officerClimbs } from '../../src/frontend/data/officerProfile';

const climb = (id: string, title: string, startDate: string, officers: { role: string; name: string; uid?: string }[], status = 'open') =>
  ({ id, title, status, startDate, officers });

describe('officerClimbs', () => {
  const docs = [
    climb('a', 'Mt. Pulag', '2026-02-01T00:00:00Z', [{ role: 'Climb leader', name: 'Ana Cruz' }]),
    climb('b', 'Mt. Apo', '2026-05-01T00:00:00Z', [{ role: 'Sweeper', name: ' ana  cruz ' }]),
    climb('c', 'Tarak', '2026-06-01T00:00:00Z', [{ role: 'Lead', name: 'Ana Cruz' }], 'cancelled'),
    climb('d', 'Marami', '2026-07-01T00:00:00Z', [{ role: 'Lead', name: 'Ben' }]),
  ];

  it('lists other public climbs by name, newest first, without this one or cancelled ones', () => {
    const got = officerClimbs('Ana Cruz', docs, 'a', new Date('2026-12-01'));
    expect(got.map((c) => [c.id, c.role])).toEqual([['b', 'Sweeper']]);
  });

  it('matches by linked account first, so a different spelling still counts', () => {
    const linked = [climb('e', 'Batulao', '2026-08-01T00:00:00Z', [{ role: 'Lead', name: 'Admer Rey Dablio', uid: 'u1' }]), climb('f', 'Gulugod', '2026-09-01T00:00:00Z', [{ role: 'Lead', name: 'Admer Dablio', uid: 'u2' }])];
    expect(officerClimbs('Admer Dablio', linked, '', new Date('2026-12-01'), 'u1').map((c) => c.id)).toEqual(['e']);
  });
});
