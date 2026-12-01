import { boardLanes, initials, laneColumns } from '../../src/frontend/data/taskBoard';
import { parseStoredView } from '../../src/frontend/data/taskExtras';
import type { Task } from '../../src/frontend/data/tasks';

const task = (patch: Partial<Task>): Task => ({
  id: 'x', title: 'T', committee: 'execom', status: 'todo', ownerUid: '', ownerName: '', startDate: '', dueDate: '', notes: '', checklist: '', repeat: '', link: '', updatedAt: 0, updatedByName: '', ...patch,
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
