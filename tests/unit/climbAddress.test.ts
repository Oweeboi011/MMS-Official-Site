import { climbAddresses, climbIdAt, isAddress } from '../../src/frontend/lib/climbAddress';
import { recordEvent } from '../../src/frontend/data/eventPaths';

const climb = (id: string, title: string, day: string, status = 'open') => ({ id, title, status, startDate: new Date(`${day}T00:00:00+08:00`) });

it('gives each climb a title and year, once each', () => {
  const found = climbAddresses([climb('B', 'Mt. Pulag', '2026-11-20'), climb('A', 'Mt. Pulag', '2026-02-07'), climb('C', 'BMCM 2027', '2027-01-16'), climb('D', 'Mt. Pulag', '2027-01-01'), climb('E', 'Draft', '2027-01-01', 'draft'), { id: 'F', title: 'Planned' }]);
  expect(Object.fromEntries(found)).toEqual({ A: 'mt-pulag-2026', B: 'mt-pulag-2026-11-20', C: 'bmcm-2027', D: 'mt-pulag-2027' });
  expect(climbIdAt(found, 'mt-pulag-2026')).toBe('A');
  expect([...found.values()].every(isAddress)).toBe(true);
  const long = climbAddresses([climb('L', `${'a'.repeat(79)} bcd`, '2026-01-01')]).get('L') ?? '';
  expect(isAddress(long)).toBe(true);
  expect(isAddress('ClcHULtztssfMQio8C0Y')).toBe(false);
});

it('opens a Training record on its BMC Proper event, else the earliest that links it', () => {
  const event = (start: string, more = {}) => ({ start, title: start, kind: 'Training', trainingRecordId: 'r', ...more });
  const events = [event('2027-02-01'), event('2027-01-03'), event('2027-01-01', { removed: true }), event('2027-01-02', { trainingRecordId: 'other' })];
  expect(recordEvent(events, 'r')?.start).toBe('2027-01-03');
  expect(recordEvent([...events, event('2027-01-16', { bmcProper: true })], 'r')?.start).toBe('2027-01-16');
  expect(recordEvent(events, 'none')).toBeUndefined();
});
