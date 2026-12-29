import type { Task, TaskInput } from '../../src/frontend/data/tasks';
import { reminderText, myWork, changeSummary, climbChoices, parseStoredView, dragDays, todayMarker, linkify, nextOccurrence, shiftDates, summaryOf, repeatNote, overdueByOwner } from '../../src/frontend/data/taskExtras';
import { CHECKLIST_MAX, checklistProgress, checklistRoom, formatChecklist, parseChecklist } from '../../src/frontend/data/taskChecklist';

const input = (extra: Partial<TaskInput> = {}): TaskInput => ({
  title: 'Prep meeting', committee: 'execom', status: 'done', ownerUid: '', ownerName: '', startDate: '', dueDate: '', notes: '', checklist: '', repeat: '', link: '', priority: 'normal', ...extra,
});
const mk = (id: string, extra: Partial<Task> = {}): Task => ({ ...input(), id, updatedAt: 0, updatedByName: '', ...extra });

describe('checklist', () => {
  it('fits far more than ten items with a remark and an assignee', () => {
    const item = { text: 'Call the venue owner to confirm the date', remark: 'Waiting for the quotation. '.repeat(3), done: false, assignee: { uid: 'A'.repeat(28), name: 'Juan Dela Cruz' } };
    expect(formatChecklist(Array(40).fill(item)).length).toBeLessThanOrEqual(CHECKLIST_MAX);
  });

  it('warns near the limit and says how much is over', () => {
    expect(checklistRoom('x'.repeat(7999))).toBe('');
    expect(checklistRoom('x'.repeat(8000))).toBe('Checklist is almost full: 2,000 characters left.');
    expect(checklistRoom('x'.repeat(10_000))).toMatch(/ 0 characters left/);
    expect(checklistRoom('x'.repeat(10_025))).toMatch(/too long by 25 characters/);
  });

  it('round-trips lines with a done mark and ignores blank lines', () => {
    const items = parseChecklist('[x] Book hall\n[ ] Print forms\n\nplain line');
    expect(items).toEqual([{ text: 'Book hall', done: true }, { text: 'Print forms', done: false }, { text: 'plain line', done: false }]);
    expect(formatChecklist(items)).toBe('[x] Book hall\n[ ] Print forms\n[ ] plain line');
  });
  it('keeps a trailing space in item text so a multi-word item can be typed', () => {
    expect(parseChecklist('[ ] Book ')).toEqual([{ text: 'Book ', done: false }]);
    expect(formatChecklist(parseChecklist('[ ] Book '))).toBe('[ ] Book ');
  });
  it('keeps line breaks in a remark, one stored line per item', () => {
    const items = [{ text: 'Book hall', done: false, remark: 'paid 50%\nbalance on the day' }];
    expect(formatChecklist(items).split('\n')).toHaveLength(1);
    expect(parseChecklist(formatChecklist(items))).toEqual(items);
  });
  it('keeps a remark after a tab and folds tabs or line breaks typed into the item', () => {
    expect(parseChecklist('[x] Book hall\tpaid 50%\n[ ] Print')).toEqual([{ text: 'Book hall', done: true, remark: 'paid 50%' }, { text: 'Print', done: false }]);
    expect(formatChecklist([{ text: 'a\tb\nc', done: false, remark: 'x\ty' }, { text: 'e', done: true, remark: '' }])).toBe('[ ] a b c\tx y\n[x] e');
  });
  it('keeps an assignee per item, with or without a remark, and reads older lines without one', () => {
    const items = [
      { text: 'Book hall', done: false, assignee: { uid: 'u1', name: 'Ana Cruz' } },
      { text: 'Print', done: true, remark: 'two copies', assignee: { uid: 'u2', name: 'Ben' } },
      { text: 'Call', done: false },
    ];
    expect(formatChecklist(items)).toBe('[ ] Book hall\t\tu1 Ana Cruz\n[x] Print\ttwo copies\tu2 Ben\n[ ] Call');
    expect(parseChecklist(formatChecklist(items))).toEqual(items);
    expect(parseChecklist('[ ] Old\tnote')).toEqual([{ text: 'Old', done: false, remark: 'note' }]);
  });
  it('shows progress only when there are items', () => {
    expect(checklistProgress('[x] a\n[ ] b\n[x] c')).toBe('2/3');
    expect(checklistProgress('')).toBe('');
  });
});

describe('linkify', () => {
  it('turns http(s) addresses into links and leaves other text alone', () => {
    expect(linkify('See https://example.com/a?b=1, then javascript:alert(1) and ftp://x')).toEqual([
      { text: 'See ' }, { text: 'https://example.com/a?b=1', href: 'https://example.com/a?b=1' }, { text: ', then javascript:alert(1) and ftp://x' },
    ]);
  });
  it('keeps balanced parentheses in an address but not the one that closes a sentence', () => {
    expect(linkify('https://en.wikipedia.org/wiki/Foo_(bar) ok')[0].href).toBe('https://en.wikipedia.org/wiki/Foo_(bar)');
    expect(linkify('(see https://example.com/a).')).toEqual([{ text: '(see ' }, { text: 'https://example.com/a', href: 'https://example.com/a' }, { text: ').' }]);
  });
  it('returns one plain segment when there is no link', () => expect(linkify('nothing here')).toEqual([{ text: 'nothing here' }]));
});

describe('summaryOf', () => {
  it('counts tasks per committee and status, with overdue and due-soon', () => {
    const rows = [
      mk('a', { status: 'todo', dueDate: '2026-11-01' }),
      mk('b', { status: 'doing', dueDate: '2026-11-25' }),
      mk('c', { status: 'done', dueDate: '2026-11-01' }),
      mk('d', { committee: 'tcom', status: 'blocked' }),
    ];
    const [exec, tcom] = summaryOf(rows, '2026-11-22');
    expect(exec).toMatchObject({ committee: 'execom', label: 'ExeCom', total: 3, overdue: 1, dueSoon: 1, counts: { todo: 1, doing: 1, blocked: 0, done: 1 } });
    expect(tcom).toMatchObject({ committee: 'tcom', total: 1, overdue: 0, counts: { blocked: 1 } });
  });
});

describe('shiftDates', () => {
  it('moves the dates that exist and leaves empty ones empty', () => {
    expect(shiftDates({ startDate: '2026-12-30', dueDate: '' }, 3)).toEqual({ startDate: '2027-01-02', dueDate: '' });
    expect(shiftDates({ startDate: '2026-12-10', dueDate: '2026-12-12' }, -1)).toEqual({ startDate: '2026-12-09', dueDate: '2026-12-11' });
  });
});

describe('nextOccurrence', () => {
  it('is nothing unless the task is done and repeats', () => {
    expect(nextOccurrence(input({ repeat: '', status: 'done' }))).toBeNull();
    expect(nextOccurrence(input({ repeat: 'weekly', status: 'doing' }))).toBeNull();
  });
  it('makes next week’s copy: to do, dates moved, checklist unticked', () => {
    expect(nextOccurrence(input({ repeat: 'weekly', startDate: '2026-12-01', dueDate: '2026-12-03', checklist: '[x] a\n[ ] b' }))).toEqual(
      input({ repeat: 'weekly', status: 'todo', startDate: '2026-12-08', dueDate: '2026-12-10', checklist: '[ ] a\n[ ] b' }),
    );
  });
  it('moves monthly tasks to the same day next month, or the last day when it is shorter', () => {
    expect(nextOccurrence(input({ repeat: 'monthly', dueDate: '2026-01-31' }))?.dueDate).toBe('2026-02-28');
    expect(nextOccurrence(input({ repeat: 'monthly', dueDate: '2026-12-15' }))?.dueDate).toBe('2027-01-15');
  });
});

describe('todayMarker', () => {
  it('places today as a percentage of the range, counting both end days', () => {
    expect(todayMarker('2026-12-01', '2026-12-10', '2026-12-01')).toBe(0);
    expect(todayMarker('2026-12-01', '2026-12-10', '2026-12-06')).toBe(50);
  });
  it('is nothing outside the range or with no range', () => {
    expect(todayMarker('2026-12-01', '2026-12-10', '2026-11-30')).toBeNull();
    expect(todayMarker('2026-12-01', '2026-12-10', '2026-12-11')).toBeNull();
    expect(todayMarker('', '', '2026-12-06')).toBeNull();
  });
});

describe('dragDays', () => {
  it('turns a horizontal drag into whole days on the timeline scale', () => {
    expect(dragDays(100, 1000, '2026-12-01', '2026-12-10')).toBe(1);
    expect(dragDays(-260, 1000, '2026-12-01', '2026-12-10')).toBe(-3);
    expect(dragDays(20, 1000, '2026-12-01', '2026-12-10')).toBe(0);
  });
  it('does nothing when the track has no width', () => expect(dragDays(100, 0, '2026-12-01', '2026-12-10')).toBe(0));
});

describe('parseStoredView', () => {
  const fallback = { mode: 'table', groupBy: 'none', view: { committee: '', status: '', ownerUid: '', sort: 'due' } };
  it('reads back what was saved', () => {
    const saved = { mode: 'timeline', groupBy: 'none', view: { committee: 'tcom', status: 'doing', ownerUid: 'u1', sort: 'title' } };
    expect(parseStoredView(JSON.stringify(saved))).toEqual(saved);
  });
  it('falls back on nothing, junk, or values it does not know', () => {
    expect(parseStoredView(null)).toEqual(fallback);
    expect(parseStoredView('not json')).toEqual(fallback);
    expect(parseStoredView(JSON.stringify({ mode: 'grid', view: { committee: 5, sort: 'chaos' } }))).toEqual(fallback);
  });
});

describe('climbChoices', () => {
  const now = new Date('2026-11-23T00:00:00Z');
  it('lists public climbs by name and dates with the site path a task can link to, newest first', () => {
    const docs = [
      { id: 'a', title: 'Mt. Pulag', startDate: '2026-12-05', endDate: '2026-12-06', status: 'open' },
      { id: 'b', title: 'Mt. Ulap', startDate: '2026-12-20', status: 'open' },
      { id: 'c', title: 'Secret draft', startDate: '2026-12-25', status: 'draft' },
      { id: 'e', title: 'Called off', startDate: '2026-12-27', status: 'open', cancellationStatus: 'cancelled' },
      { title: 'No id', startDate: '2026-12-26', status: 'open' },
    ];
    expect(climbChoices(docs, now)).toEqual([
      { path: '/climbs/b', label: 'Mt. Ulap (Dec 20)', start: '2026-12-20' },
      { path: '/climbs/a', label: 'Mt. Pulag (Dec 5–6)', start: '2026-12-05' },
    ]);
  });
});

describe('changeSummary', () => {
  const before = input({ status: 'todo', ownerName: 'Ana', ownerUid: 'u1', dueDate: '2026-12-01' });
  it('says a task was created when there is nothing before it', () => expect(changeSummary(null, input())).toBe('Created'));
  it('names each change in plain words, joined', () => {
    expect(changeSummary(before, { ...before, status: 'done', dueDate: '2026-12-05' })).toBe('Status To do → Done; Due 2026-12-01 → 2026-12-05');
    expect(changeSummary(before, { ...before, ownerName: 'Ben', ownerUid: 'u2' })).toBe('Owner Ana → Ben');
  });
  it('shows (none) for an empty side', () => {
    expect(changeSummary(before, { ...before, ownerName: '', ownerUid: '', dueDate: '' })).toBe('Owner Ana → (none); Due 2026-12-01 → (none)');
  });
  it('notes edits to long text without copying it', () => {
    expect(changeSummary(before, { ...before, notes: 'new', checklist: '[ ] a', link: '/x', repeat: 'weekly', title: 'Renamed' })).toBe('Title changed; Notes edited; Checklist edited; Repeat Does not repeat → Every week; Link changed');
  });
  it('says so when nothing changed', () => expect(changeSummary(before, before)).toBe('Saved with no changes'));
});

describe('reminderText', () => {
  const today = '2026-11-23';
  const mine = (id: string, extra: Partial<Task>) => mk(id, { ownerUid: 'u1', status: 'doing', ...extra });
  it('is empty when nothing of mine is late or due soon', () => {
    expect(reminderText([mine('a', { dueDate: '2026-12-30' }), mine('b', { dueDate: '' }), mk('c', { ownerUid: 'u2', dueDate: '2026-11-20' })], 'u1', today)).toBe('');
  });
  it('counts my overdue tasks and the ones due in the next 7 days, never done ones or other people’s', () => {
    const rows = [
      mine('late', { dueDate: '2026-11-01' }), mine('today', { dueDate: '2026-11-23' }), mine('edge', { dueDate: '2026-11-30' }),
      mine('far', { dueDate: '2026-12-01' }), mine('done', { dueDate: '2026-11-01', status: 'done' }), mk('theirs', { ownerUid: 'u2', dueDate: '2026-11-01' }),
    ];
    expect(reminderText(rows, 'u1', today)).toBe('You have 1 overdue task and 2 due in the next 7 days.');
  });
  it('uses plain plurals', () => {
    expect(reminderText([mine('a', { dueDate: '2026-11-01' }), mine('b', { dueDate: '2026-11-02' })], 'u1', today)).toBe('You have 2 overdue tasks.');
    expect(reminderText([mine('a', { dueDate: '2026-11-25' })], 'u1', today)).toBe('You have 1 task due in the next 7 days.');
  });
  it('also counts tasks where I hold an open checklist item', () => {
    expect(reminderText([mk('help', { ownerUid: 'u2', status: 'todo', dueDate: '2026-11-01', checklist: '[ ] Call\t\tu1 Ana' })], 'u1', today)).toBe('You have 1 overdue task.');
  });
});

describe('myWork', () => {
  const today = '2026-11-23';
  it('counts my open tasks, late, due soon, blocked and my open checklist items', () => {
    const rows = [
      mk('own', { ownerUid: 'u1', status: 'blocked', dueDate: '2026-11-01', checklist: '[ ] A\t\tu2 Ben' }),
      mk('help', { ownerUid: 'u2', status: 'doing', dueDate: '2026-11-25', checklist: '[ ] B\t\tu1 Ana\n[ ] C\t\tu1 Ana\n[x] D\t\tu1 Ana' }),
      mk('done', { ownerUid: 'u1', status: 'done' }),
      mk('theirs', { ownerUid: 'u2', status: 'todo', checklist: '[ ] E\t\tu2 Ben' }),
    ];
    const w = myWork(rows, 'u1', today);
    expect(w.tasks.map((t) => t.id)).toEqual(['own', 'help']);
    expect([w.overdue, w.dueSoon, w.blocked, w.items]).toEqual([1, 1, 1, 2]);
  });
});

describe('repeatNote', () => {
  it('says what marking a repeating task done does, with the next due date', () => {
    expect(repeatNote(input({ repeat: '' }))).toBe('');
    expect(repeatNote(input({ repeat: 'weekly', dueDate: '2026-12-22' }))).toContain('due 2026-12-29');
    expect(repeatNote(input({ repeat: 'monthly', dueDate: '' }))).toContain('next period');
  });
});

describe('overdueByOwner', () => {
  it('counts overdue unfinished tasks per owner, most first', () => {
    const t = (id: string, ownerName: string, dueDate: string, status: Task['status'] = 'todo') => ({ ...input({ ownerName, dueDate, status }), id, updatedAt: 0, updatedByName: '' }) as Task;
    expect(overdueByOwner([t('1', 'Ana', '2026-12-01'), t('2', 'Ana', '2026-12-02'), t('3', '', '2026-12-01'), t('4', 'Ben', '2026-12-01', 'done'), t('5', 'Ben', '2027-01-01')], '2026-12-21'))
      .toEqual([['Ana', 2], ['Unassigned', 1]]);
  });
});
