import { describe, expect, it } from 'vitest';
import { autoCloseout, confirmedAttendance, fillBlanks } from '../../src/frontend/data/closeoutAuto';
import { toCloseoutReport } from '../../src/frontend/data/climbCloseout';
import { toAdminReg, type AdminReg } from '../../src/frontend/data/adminRegistrations';
import { toClimbDetail } from '../../src/frontend/data/climbDetail';

const reg = (id: string, status: string, guests: { name: string }[] = []): AdminReg => toAdminReg(id, { status, name: id, memberType: 'member', guests });
const regs = [reg('a', 'confirmed', [{ name: 'G' }]), reg('b', 'cancelled'), reg('c', 'confirmed')];
const climb = toClimbDetail({ title: 'Mt. X', date: '2026-11-28', location: 'Bakun, Benguet', type: 'major',
  itinerary: [{ day: 'Day 1', entries: [{ time: '05:00', activity: 'Jump-off' }] }], officers: [{ name: 'Ana', role: 'Team Leader' }] }, new Date('2026-12-22'));

describe('post-climb report auto-fill', () => {
  const auto = autoCloseout({ climbId: 'x', climb, regs, contacts: [], expenses: [] });

  it('ticks confirmed people and their guests', () => {
    expect(confirmedAttendance(regs)).toEqual(['a', 'a:guest:0', 'c']);
    expect(auto.attendance).toEqual(['a', 'a:guest:0', 'c']);
  });

  it('fills the blank parts of a saved placeholder from the climb', () => {
    const saved = toCloseoutReport('x', { status: 'missing' });
    const filled = fillBlanks(saved, auto, regs);
    expect(filled.actualLocation).toBe('Bakun, Benguet');
    expect(filled.actualDates).not.toBe('');
    expect(filled.details.itinerary).toEqual([{ day: 'Day 1', time: '05:00', activity: 'Jump-off', masl: '' }]);
    expect(filled.details.officials).toEqual([{ role: 'Team Leader', name: 'Ana' }]);
    expect(filled.attendance).toHaveLength(3);
    expect(filled.attendanceConfirmed).toBe(false);
  });

  it('keeps what officers already wrote', () => {
    const saved = toCloseoutReport('x', { status: 'draft', postClimb: { actualLocation: 'Kabayan', attendance: ['c'], narrative: 'Rainy' } });
    const filled = fillBlanks(saved, auto, regs);
    expect(filled.actualLocation).toBe('Kabayan');
    expect(filled.attendance).toEqual(['c']);
    expect(filled.narrative).toBe('Rainy');
  });
});
