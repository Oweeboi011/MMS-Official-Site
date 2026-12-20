import type { CloseoutReport } from './climbCloseout';

// The printed MMS Post Climb Report: attendance sheet, feedback split, and financial statement totals.
export function attendanceSheet(r: CloseoutReport) {
  return r.roster.map((p, i) => ({ n: i + 1, name: p.name, preClimb: r.details.preClimb.includes(p.key), proper: r.attendance.includes(p.key) }));
}

// The template has one feedback table for guests, trainees and make-ups and one for members.
export function feedbackTables(people: Record<string, string>[]) {
  const isMember = (p: Record<string, string>) => p.type.trim().toLowerCase() === 'member';
  return { others: people.filter((p) => !isMember(p)), members: people.filter(isMember) };
}

export function statementTotals(r: CloseoutReport) {
  const f = r.financial;
  if (!f) return null;
  const columns = f.feeLines.map((_, i) => f.participants.reduce((s, p) => s + (p.amounts[i] ?? 0), 0));
  const expenses = f.expenseLines.reduce((s, e) => s + e.amount, 0);
  return { columns, expenses };
}

// "Class 4 · 30 km / 27 h up · 3 days 2 nights · 2600 MASL": the template's trail rating line, blanks left out.
export function trailLine(d: CloseoutReport['details']) {
  const pair = (km: string, hrs: string, way: string) => {
    const parts = [km && `${km} km`, hrs && `${hrs} h`].filter(Boolean);
    return parts.length ? [parts.join(' / '), way].join(' ') : '';
  };
  const stay = [d.days && `${d.days} days`, d.nights && `${d.nights} nights`].filter(Boolean).join(' ');
  return [d.trailClass, pair(d.kmUp, d.hrsUp, 'up'), pair(d.kmDown, d.hrsDown, 'down'), stay, d.elevation && `${d.elevation} MASL`].filter(Boolean).join(' · ');
}
