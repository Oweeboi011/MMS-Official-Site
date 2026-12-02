import { describe, expect, it } from 'vitest';
import { clubRoles, officerClimbs } from '../../src/frontend/data/officerProfile';

const climb = (id: string, title: string, startDate: string, officers: { role: string; name: string }[], status = 'open') =>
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
});

describe('clubRoles', () => {
  it('lists posts with term and current mark', () => {
    expect(clubRoles('Ana Cruz', [{ name: 'Ana Cruz', role: 'Treasurer', term: '2026', current: true }, { name: 'Ben', role: 'President' }]))
      .toEqual(['Treasurer (2026) · current']);
  });
});
