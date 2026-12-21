import { boardLanes, laneColumns, projectName, shownTasks } from '../../src/frontend/data/taskBoard';
import { initials } from '../../src/frontend/lib/personBadge';
import { parseStoredView } from '../../src/frontend/data/taskExtras';
import { isStaleDone, searchTasks, type Task, type TaskView } from '../../src/frontend/data/tasks';

const task = (patch: Partial<Task>): Task => ({
  id: 'x', title: 'T', committee: 'execom', status: 'todo', ownerUid: '', ownerName: '', startDate: '', dueDate: '', notes: '', checklist: '', repeat: '', link: '', priority: 'normal', updatedAt: 0, updatedByName: '', ...patch,
});

const tasks = [
  task({ id: '1', title: 'Book venue', ownerUid: 'u2', ownerName: 'Zed', status: 'doing', dueDate: '2026-12-10' }),
  task({ id: '2', title: 'Print forms', ownerUid: 'u1', ownerName: 'Ana', status: 'todo', dueDate: '2026-12-05', committee: 'tcom' }),
  task({ id: '3', title: 'Find sponsor', status: 'todo' }),
  task({ id: '4', title: 'Order shirts', ownerUid: 'u1', ownerName: 'Ana', status: 'todo', dueDate: '2026-12-01' }),
];

describe('board lanes', () => {
  it('is one lane without a label when not grouped', () => {
    expect(boardLanes(tasks, 'none')).toEqual([{ key: 'all', label: '', tasks }]);
  });

  it('groups by person A to Z with the unassigned lane last', () => {
    expect(boardLanes(tasks, 'owner').map((l) => [l.label, l.tasks.length])).toEqual([['Ana', 2], ['Zed', 1], ['Unassigned', 1]]);
  });

  it('groups by committee and leaves out an empty one', () => {
    expect(boardLanes(tasks, 'committee').map((l) => [l.label, l.tasks.length])).toEqual([['ExeCom', 3], ['TCom', 1]]);
    expect(boardLanes([task({})], 'committee').map((l) => l.label)).toEqual(['ExeCom']);
  });
});

describe('board columns', () => {
  it('has the four statuses in order, soonest due first and undated last', () => {
    const cols = laneColumns(tasks);
    expect(cols.map((c) => c.label)).toEqual(['To do', 'Doing', 'Blocked', 'Done']);
    expect(cols[0].tasks.map((t) => t.title)).toEqual(['Order shirts', 'Print forms', 'Find sponsor']);
    expect(cols[1].tasks.map((t) => t.title)).toEqual(['Book venue']);
    expect(cols[2].tasks).toEqual([]);
  });

  it('makes initials from the first two words', () => {
    expect(initials('Ana Maria Cruz')).toBe('AM');
    expect(initials('  ')).toBe('?');
  });
});

describe('remembered view', () => {
  it('remembers the board and its grouping', () => {
    const raw = JSON.stringify({ mode: 'board', groupBy: 'owner', view: { committee: '', status: '', ownerUid: '', sort: 'due' } });
    expect(parseStoredView(raw)).toMatchObject({ mode: 'board', groupBy: 'owner' });
  });

  it('falls back to no grouping for old or odd data', () => {
    expect(parseStoredView(JSON.stringify({ mode: 'table', view: { sort: 'due' } }))).toMatchObject({ mode: 'table', groupBy: 'none' });
    expect(parseStoredView(JSON.stringify({ mode: 'board', groupBy: 'nope', view: { sort: 'due' } })).groupBy).toBe('none');
    expect(parseStoredView('not json')).toMatchObject({ mode: 'table', groupBy: 'none' });
  });
});

describe('search and old done tasks', () => {
  const day = 86_400_000;
  const now = Date.parse('2026-12-01T00:00:00Z');
  const all = [
    task({ id: 'a', title: 'Book venue', ownerName: 'Ana Cruz', notes: 'Pulag deposit' }),
    task({ id: 'b', title: 'Print forms', status: 'done', updatedAt: now - 20 * day }),
    task({ id: 'c', title: 'Close accounts', status: 'done', updatedAt: now - 2 * day }),
    task({ id: 'd', title: 'Old, unknown date', status: 'done', updatedAt: 0 }),
  ];
  const view: TaskView = { committee: '', status: '', ownerUid: '', sort: 'title' };

  it('searches title, notes and owner, every word must match', () => {
    expect(searchTasks(all, 'pulag').map((t) => t.id)).toEqual(['a']);
    expect(searchTasks(all, 'ana deposit').map((t) => t.id)).toEqual(['a']);
    expect(searchTasks(all, 'ana nothing')).toEqual([]);
    expect(searchTasks(all, '  ')).toEqual(all);
  });

  it('calls a done task old after 14 days, never one with an unknown date', () => {
    expect(all.map((t) => isStaleDone(t, now))).toEqual([false, true, false, false]);
  });

  it('hides old done tasks only when asked, and says how many', () => {
    expect(shownTasks(all, view, '', true, now)).toMatchObject({ hidden: 1 });
    expect(shownTasks(all, view, '', true, now).shown.map((t) => t.id)).toEqual(['a', 'c', 'd']); // by title
    expect(shownTasks(all, view, '', false, now)).toMatchObject({ hidden: 0 });
    expect(shownTasks(all, view, 'print', true, now)).toEqual({ shown: [], hidden: 1 });
  });
});

describe('project lanes', () => {
  const linked = [
    task({ id: 'p1', title: 'Permit', link: '/climbs/pulag', startDate: '2026-12-10', dueDate: '2026-12-12' }),
    task({ id: 'p2', title: 'Transport', link: '/climbs/pulag', startDate: '2026-12-01', dueDate: '2026-12-05' }),
    task({ id: 'p3', title: 'Banner', link: '/climbs/marami', startDate: '2026-11-20', dueDate: '2026-11-25' }),
    task({ id: 'p4', title: 'Admin', startDate: '2026-11-01', dueDate: '2026-11-02' }),
  ];

  it('groups tasks by what they link to, earliest project first, no project last, named from the climb list', () => {
    const lanes = boardLanes(linked, 'project', { '/climbs/pulag': 'Mt. Pulag (Dec 10-12)' });
    expect(lanes.map((l) => [l.label, l.tasks.length])).toEqual([['Climb: Marami', 1], ['Mt. Pulag (Dec 10-12)', 2], ['No project', 1]]);
  });
});

describe('project names', () => {
  it('reads a climb link as a name, and leaves other pages as their path', () => {
    expect(projectName('/climbs/mt-pulag-2026')).toBe('Climb: Mt pulag 2026');
    expect(projectName('/activities/open-climbs')).toBe('/activities/open-climbs');
  });
});
