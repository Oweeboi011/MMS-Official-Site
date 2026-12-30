import type { Task } from '../../src/frontend/data/tasks';
import type { Account } from '../../src/frontend/services/auth';
import { removeTask, saveTask } from '../../src/frontend/services/tasks';

const calls = vi.hoisted(() => ({
  added: [] as { path: string; body: Record<string, unknown> }[],
  updated: [] as Record<string, unknown>[],
  deleted: [] as string[],
  failHistory: false,
  stall: '',
  drop: (() => undefined) as (e: Error) => void,
  rounds: 0,
}));
vi.mock('firebase/firestore/lite', () => ({
  addDoc: async (c: { path: string }, body: Record<string, unknown>) => {
    if (calls.stall && c.path.endsWith(calls.stall)) return new Promise(() => undefined);
    if (c.path.endsWith('/history') && calls.failHistory) throw new Error('permission-denied');
    calls.added.push({ path: c.path, body });
    return { id: `new${calls.added.length}` };
  },
  updateDoc: async (_d: unknown, body: Record<string, unknown>) => { calls.updated.push(body); },
  collection: (_db: unknown, ...path: string[]) => ({ path: path.join('/') }),
  doc: (parent: { path?: string }, ...path: string[]) => {
    const parts = [parent.path, ...(path.length ? path : ['auto'])].filter(Boolean);
    return { path: parts.join('/'), id: parts[parts.length - 1] };
  },
  writeBatch: () => {
    const sets: { path: string; body: Record<string, unknown> }[] = [];
    const updates: Record<string, unknown>[] = [];
    return {
      set: (d: { path: string }, body: Record<string, unknown>) => { sets.push({ path: d.path, body }); },
      update: (d: { path: string }, body: Record<string, unknown>) => { updates.push({ ...body, path: d.path }); },
      commit: async () => {
        if (calls.stall === 'never lands') await new Promise(() => undefined);
        if (sets.some((x) => calls.added.some((a) => a.path === x.path))) throw new Error('permission-denied'); // no second create
        calls.added.push(...sets);
        calls.updated.push(...updates);
        if (calls.stall === 'answer lost') await new Promise((_, reject) => { calls.drop = reject; });
      },
    };
  },
  getDoc: async (d: { path: string }) => ({ exists: () => calls.added.some((a) => a.path === d.path) }),
  deleteDoc: async (d: { path: string }) => { calls.deleted.push(d.path); },
  getDocs: async () => { calls.rounds += 1; return calls.rounds === 1 ? { empty: false, docs: [{ ref: { path: 'tasks/t1/history/h1' } }] } : { empty: true, docs: [] }; },
  limit: () => ({}), orderBy: () => ({}), query: (c: unknown) => c, serverTimestamp: () => 'now',
}));
vi.mock('../../src/frontend/services/firebase', () => ({ firebase: () => ({ db: {} }) }));
vi.mock('../../src/frontend/services/firebaseEnv', () => ({ writesEnabled: true, readOnlyMessage: 'read only' }));
vi.mock('../../src/frontend/services/auditLog', () => ({ logAudit: async () => undefined }));

const account: Account = { uid: 'u1', email: 'a@x.com', role: 'member', emailVerified: true, name: 'Ana', groups: ['execom'] };
const task = { title: ' Prep ', committee: 'execom', status: 'done', ownerUid: '', ownerName: '', startDate: '2026-12-01', dueDate: '2026-12-03', notes: '', checklist: '[x] a', repeat: 'weekly', link: '', priority: 'normal' } as const;
const before = (status: Task['status']): Task => ({ ...task, title: 'Prep', status, id: 't1', updatedAt: 0, updatedByName: '' }); // stored titles are trimmed
const historyOf = (taskId: string) => calls.added.filter((a) => a.path === `tasks/${taskId}/history`);

beforeEach(() => { calls.added = []; calls.updated = []; calls.deleted = []; calls.failHistory = false; calls.stall = ''; calls.rounds = 0; });

describe('saveTask on a stalled connection', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('gives up with a reason instead of waiting for good', async () => {
    calls.stall = 'never lands';
    const result = expect(saveTask(account, { ...task, repeat: '' }, 't1')).rejects.toThrow('no answer from the server');
    await vi.advanceTimersByTimeAsync(15_000);
    await result;
  });

  it('updates the same task when a new one is saved again after a lost answer', async () => {
    calls.stall = 'answer lost';
    const input = { ...task, repeat: '' } as const;
    const first = expect(saveTask(account, input, undefined, undefined, 'n1')).rejects.toThrow('no answer');
    await vi.advanceTimersByTimeAsync(15_000);
    await first;
    calls.stall = '';
    await saveTask(account, { ...input, title: 'Prep 2' }, undefined, undefined, 'n1');
    expect(calls.added.filter((a) => a.path === 'tasks/n1')).toHaveLength(1);
    expect(calls.updated).toMatchObject([{ title: 'Prep 2' }]);
    calls.drop(new Error('network')); // the first try fails late: it must not put its old text back
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.updated).toHaveLength(1);
  });

  it('adds one next copy when a finished repeating task is saved again', async () => {
    calls.stall = 'answer lost';
    const first = expect(saveTask(account, task, 't1', before('doing'), 'n1')).rejects.toThrow('no answer');
    await vi.advanceTimersByTimeAsync(15_000);
    await first;
    calls.stall = '';
    await saveTask(account, task, 't1', before('doing'), 'n1');
    expect(calls.added.filter((a) => a.path === 'tasks/n1-next')).toHaveLength(1);
  });

  it('adds the copy when a new task that already landed is saved again as done', async () => {
    calls.stall = 'answer lost';
    const first = expect(saveTask(account, { ...task, status: 'todo' }, undefined, undefined, 'n1')).rejects.toThrow('no answer');
    await vi.advanceTimersByTimeAsync(15_000);
    await first;
    calls.stall = '';
    await saveTask(account, task, undefined, undefined, 'n1');
    expect(calls.updated).toMatchObject([{ path: 'tasks/n1', status: 'done' }]);
    expect(calls.added.map((a) => a.path).filter((x) => /^tasks\/[^/]+$/.test(x))).toEqual(['tasks/n1', 'tasks/n1-next']);
  });

  it('still finishes a repeating task whose next copy would pass the last allowed year', async () => {
    await saveTask(account, { ...task, startDate: '', dueDate: '2039-12-28' }, 't1', before('doing'));
    expect(calls.updated).toHaveLength(1);
    expect(calls.added.filter((a) => /^tasks\/[^/]+$/.test(a.path))).toHaveLength(0);
  });

  it('counts a stored task as saved when only its history note stalls', async () => {
    calls.stall = '/history';
    const result = expect(saveTask(account, { ...task, repeat: '' }, 't1')).resolves.toBeUndefined();
    await vi.advanceTimersByTimeAsync(5000);
    await result;
  });
});

describe('saveTask', () => {
  it('stamps who changed the task', async () => {
    await saveTask(account, { ...task, repeat: '' }, 't1');
    expect(calls.updated[0]).toMatchObject({ title: 'Prep', updatedByName: 'Ana' });
  });
  it('adds next week’s copy when a repeating task is finished', async () => {
    await saveTask(account, task, 't1', before('doing'));
    const copy = calls.added.find((a) => a.path === 'tasks/auto-next');
    expect(copy?.body).toMatchObject({ status: 'todo', startDate: '2026-12-08', dueDate: '2026-12-10', checklist: '[ ] a', createdBy: 'u1' });
  });
  it('does not add another copy when the task was already done', async () => {
    await saveTask(account, task, 't1', before('done'));
    expect(calls.added.filter((a) => /^tasks\/[^/]+$/.test(a.path))).toHaveLength(0);
  });
  it('writes what changed, and who, to the task’s history', async () => {
    await saveTask(account, task, 't1', before('doing'));
    expect(historyOf('t1')[0].body).toMatchObject({ byUid: 'u1', byName: 'Ana', summary: 'Status Doing → Done' });
  });
  it('notes the copy’s history as well', async () => {
    await saveTask(account, task, 't1', before('doing'));
    expect(historyOf('auto-next')[0]?.body.summary).toBe('Created as the next copy of “Prep”');
  });
  it('still saves when the history note cannot be written', async () => {
    calls.failHistory = true;
    await expect(saveTask(account, { ...task, repeat: '' }, 't1', before('doing'))).resolves.toBeUndefined();
    expect(calls.updated).toHaveLength(1);
  });
});

describe('history notes', () => {
  it('skips a save that changed nothing, even if a trailing space was typed', async () => {
    await saveTask(account, { ...task, status: 'doing' }, 't1', before('doing'));
    expect(historyOf('t1')).toHaveLength(0);
  });
  it('cuts a very long summary to the 500 characters the rules allow', async () => {
    const old: Task = { ...before('todo'), ownerUid: 'u1', ownerName: 'a'.repeat(200), notes: 'n', checklist: '[ ] c', link: '/a', repeat: '' };
    await saveTask(account, { ...task, status: 'doing', ownerUid: 'u2', ownerName: 'b'.repeat(200), notes: 'm', checklist: '[ ] d', link: '/b', repeat: 'weekly' }, 't1', old);
    expect(String(historyOf('t1')[0].body.summary)).toHaveLength(500);
  });
});

describe('removeTask', () => {
  it('deletes the task, then its history', async () => {
    await removeTask(before('todo'));
    expect(calls.deleted).toEqual(['tasks/t1', 'tasks/t1/history/h1']);
  });
});
