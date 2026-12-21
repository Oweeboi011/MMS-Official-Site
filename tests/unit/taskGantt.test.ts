import { dayCells, dayNum, daysFromPx, ganttRange, isoOf, laneSummary, mondayIndex, monthSegments, resizeDates, spanOf } from '../../src/frontend/data/taskGantt';
import type { Task } from '../../src/frontend/data/tasks';

const task = (patch: Partial<Task>): Task => ({
  id: 'x', title: 'T', committee: 'execom', status: 'todo', ownerUid: '', ownerName: '', startDate: '', dueDate: '', notes: '', checklist: '', repeat: '', link: '', priority: 'normal', updatedAt: 0, updatedByName: '', ...patch,
});

describe('gantt spans', () => {
  it('runs from start to due, inclusive, whichever way round they are typed', () => {
    const s = spanOf({ startDate: '2026-12-03', dueDate: '2026-12-05' });
    expect(s && s.end - s.start + 1).toBe(3);
    const flipped = spanOf({ startDate: '2026-12-05', dueDate: '2026-12-03' });
    expect(flipped).toEqual(s);
  });

  it('is a one-day bar with one date, and not on the chart with none', () => {
    expect(spanOf({ startDate: '', dueDate: '2026-12-03' })).toEqual({ start: dayNum('2026-12-03'), end: dayNum('2026-12-03') });
    expect(spanOf({ startDate: '2026-12-03', dueDate: '' })).toEqual({ start: dayNum('2026-12-03'), end: dayNum('2026-12-03') });
    expect(spanOf({ startDate: '', dueDate: '' })).toBeNull();
  });

  it('round-trips day numbers and ISO dates', () => {
    expect(isoOf(dayNum('2026-12-31'))).toBe('2026-12-31');
    expect(dayNum('2026-12-02') - dayNum('2026-12-01')).toBe(1);
  });
});

describe('gantt range', () => {
  it('covers every bar and today, with room each side', () => {
    const r = ganttRange([task({ startDate: '2026-11-20', dueDate: '2026-12-10' })], '2026-12-01');
    expect(r.from).toBeLessThan(dayNum('2026-11-20'));
    expect(r.to).toBeGreaterThan(dayNum('2026-12-22'));
  });

  it('is never shorter than six weeks, even with no tasks', () => {
    const r = ganttRange([], '2026-12-01');
    expect(r.to - r.from + 1).toBeGreaterThanOrEqual(42);
    expect(r.from).toBeLessThan(dayNum('2026-12-01'));
  });
});

describe('gantt header', () => {
  it('splits the days into month segments that add up', () => {
    const from = dayNum('2026-11-28');
    const to = dayNum('2026-12-04');
    const segs = monthSegments(from, to);
    expect(segs.map((s) => s.days)).toEqual([3, 4]);
    expect(segs.reduce((n, s) => n + s.days, 0)).toBe(to - from + 1);
  });

  it('marks weekends and Mondays', () => {
    const cells = dayCells(dayNum('2026-12-05'), dayNum('2026-12-07')); // Sat, Sun, Mon
    expect(cells.map((c) => [c.weekday, c.weekend, c.monday])).toEqual([['S', true, false], ['S', true, false], ['M', false, true]]);
    expect(mondayIndex(dayNum('2026-12-07'))).toBe(0);
    expect(mondayIndex(dayNum('2026-12-06'))).toBe(6);
  });
});

describe('resizing a bar', () => {
  const t = { startDate: '2026-12-03', dueDate: '2026-12-10' };
  it('moves only the edge that was dragged', () => {
    expect(resizeDates(t, 'due', 2)).toEqual({ startDate: '2026-12-03', dueDate: '2026-12-12' });
    expect(resizeDates(t, 'start', -1)).toEqual({ startDate: '2026-12-02', dueDate: '2026-12-10' });
  });

  it('never lets a bar end before it starts', () => {
    expect(resizeDates(t, 'due', -30)).toEqual({ startDate: '2026-12-03', dueDate: '2026-12-03' });
    expect(resizeDates(t, 'start', 30)).toEqual({ startDate: '2026-12-10', dueDate: '2026-12-10' });
  });

  it('leaves a task with no dates alone', () => {
    expect(resizeDates({ startDate: '', dueDate: '' }, 'due', 3)).toEqual({ startDate: '', dueDate: '' });
  });
});

describe('pixels to days', () => {
  it('rounds to whole days and survives a zero scale', () => {
    expect(daysFromPx(30, 14)).toBe(2);
    expect(daysFromPx(-8, 14)).toBe(-1);
    expect(daysFromPx(100, 0)).toBe(0);
  });
});

describe('lane summary', () => {
  it('spans the first start to the last due and counts what is done', () => {
    const sum = laneSummary([
      task({ startDate: '2026-12-01', dueDate: '2026-12-05', status: 'done' }),
      task({ startDate: '2026-12-03', dueDate: '2026-12-10' }),
      task({ dueDate: '2026-12-08', status: 'done' }),
      task({ status: 'todo' }),
    ]);
    expect(sum).toMatchObject({ total: 4, done: 2, percent: 50 });
    expect(sum && isoOf(sum.start)).toBe('2026-12-01');
    expect(sum && isoOf(sum.end)).toBe('2026-12-10');
  });

  it('has none for no tasks or no dates', () => {
    expect(laneSummary([])).toBeNull();
    expect(laneSummary([task({})])).toBeNull();
  });
});
