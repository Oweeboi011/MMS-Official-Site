// tasks: BOT, ExeCom and TCom tracker; groupMembers: who can own a task (rules: firestore.rules, ADR 0012).
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore/lite';
import { NO_CHANGE, changeSummary, nextOccurrence } from '../data/taskExtras';
import { within } from '../lib/within';
import { climbLinks, openTasksFor, taskInput, toTask, validateTask, type Task, type TaskInput } from '../data/tasks';
import { toTemplate, type TaskTemplate, type TemplateRow } from '../data/taskTemplates';
import { logAudit } from './auditLog';
import type { Account } from './auth';
import { firebase } from './firebase';
import { listUsers } from './users';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

const tasks = () => collection(firebase().db, 'tasks');
export const TASK_LIMIT = 500;
export const TASK_WAIT_MS = 15_000;

// Newest changes first, so the limit drops the oldest tasks. Only when it bites, a second read adds every open task,
// so old unfinished work never drops off (no extra reads in the usual case).
export async function loadTasks(max = TASK_LIMIT): Promise<Task[]> {
  const recent = (await getDocs(query(tasks(), orderBy('updatedAt', 'desc'), limit(max)))).docs.map((d) => toTask(d.id, d.data()));
  if (recent.length < max) return recent;
  const open = (await getDocs(query(tasks(), where('status', 'in', ['todo', 'doing', 'blocked'])))).docs.map((d) => toTask(d.id, d.data()));
  const seen = new Set(recent.map((t) => t.id));
  return [...recent, ...open.filter((t) => !seen.has(t.id))];
}

// Open tasks linked to one climb, for its admin page (equality on link: no extra index).
export async function loadClimbTasks(climbId: string): Promise<Task[]> {
  const snap = await getDocs(query(tasks(), where('link', 'in', climbLinks(climbId))));
  return openTasksFor(snap.docs.map((d) => toTask(d.id, d.data())), climbId);
}

// groups: which of bot / execom / tcom the person holds, so the form can list a committee's members first.
export interface TaskOwner { uid: string; name: string; groups?: string[]; canSeeTasks?: boolean }

const groupsOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((g): g is string => typeof g === 'string') : []);

export async function loadOwners(): Promise<TaskOwner[]> {
  const snap = await getDocs(query(collection(firebase().db, 'groupMembers'), limit(200)));
  return snap.docs.map((d) => ({ uid: d.id, name: String(d.data().name ?? ''), groups: groupsOf(d.data().groups) })).sort((a, b) => a.name.localeCompare(b.name));
}

// Admin board: any existing account can own a task (admins may read every user; the rules do not tie a task owner to a group).
export async function loadAccountOwners(): Promise<TaskOwner[]> {
  const users = await listUsers();
  return users.map((u) => ({ uid: u.uid, name: u.name || u.email, groups: u.groups, canSeeTasks: u.role === 'admin' || u.groups.length > 0 })).filter((o) => o.name).sort((a, b) => a.name.localeCompare(b.name));
}

const stored = (account: Account, input: TaskInput) =>
  ({ ...input, title: input.title.trim(), notes: input.notes.trim(), updatedByName: account.name || 'An officer', updatedBy: account.uid, updatedAt: serverTimestamp() });

export interface TaskEvent { id: string; byName: string; summary: string; at: number }

// tasks/{id}/history: what changed and who did it. Best effort: a failed note never fails the task save.
async function logHistory(account: Account, taskId: string, summary: string): Promise<void> {
  try {
    if (summary === NO_CHANGE) return;
    // The rules cap the summary at 500 characters; cut here so a long title cannot lose the note.
    await addDoc(collection(firebase().db, 'tasks', taskId, 'history'), { at: serverTimestamp(), byUid: account.uid, byName: account.name || 'An officer', summary: summary.slice(0, 500) });
  } catch { /* history is a convenience; the audit log keeps the record */ }
}

const templates = () => collection(firebase().db, 'taskTemplates');
export async function loadTemplates(): Promise<TaskTemplate[]> {
  const snap = await getDocs(query(templates(), limit(50)));
  return snap.docs.map((d) => toTemplate(d.id, d.data())).sort((a, b) => a.name.localeCompare(b.name));
}
export async function saveTemplate(account: Account, name: string, rows: TemplateRow[], id?: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const data = { name: name.trim().slice(0, 100), rows: rows.slice(0, 50), updatedBy: account.uid, updatedAt: serverTimestamp() };
  if (id) await updateDoc(doc(templates(), id), data);
  else await addDoc(templates(), data);
  await logAudit({ action: 'task template saved', targetType: 'task', targetId: id ?? 'new', targetLabel: data.name, details: `${rows.length} tasks` });
}
export async function removeTemplate(t: TaskTemplate): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await deleteDoc(doc(templates(), t.id));
  await logAudit({ action: 'task template removed', targetType: 'task', targetId: t.id, targetLabel: t.name });
}

export interface TaskComment { id: string; byUid: string; byName: string; text: string; at: number }

// tasks/{id}/comments (Tasks #11): a discussion per task. Officers read and post; you remove your own (admins any).
export async function loadComments(taskId: string): Promise<TaskComment[]> {
  const snap = await getDocs(query(collection(firebase().db, 'tasks', taskId, 'comments'), orderBy('at', 'asc'), limit(100)));
  return snap.docs.map((d) => {
    const at = d.data().at as { toMillis?: () => number } | undefined;
    return { id: d.id, byUid: String(d.data().byUid ?? ''), byName: String(d.data().byName ?? ''), text: String(d.data().text ?? ''), at: at?.toMillis?.() ?? 0 };
  });
}

export async function addComment(account: Account, taskId: string, text: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const body = text.trim().slice(0, 1000);
  if (!body) return;
  await addDoc(collection(firebase().db, 'tasks', taskId, 'comments'), { at: serverTimestamp(), byUid: account.uid, byName: account.name || 'An officer', text: body });
}

export const removeComment = (taskId: string, id: string) => deleteDoc(doc(firebase().db, 'tasks', taskId, 'comments', id));

export async function loadHistory(taskId: string): Promise<TaskEvent[]> {
  const snap = await getDocs(query(collection(firebase().db, 'tasks', taskId, 'history'), orderBy('at', 'desc'), limit(20)));
  return snap.docs.map((d) => {
    const at = d.data().at as { toMillis?: () => number } | undefined;
    return { id: d.id, byName: String(d.data().byName ?? ''), summary: String(d.data().summary ?? ''), at: at?.toMillis?.() ?? 0 };
  });
}

const LATE = 'no answer from the server. It may still go through: check your connection and the list before trying again.';

// One id per open form, so saving again after a lost answer can't add the task (or a repeating task's next copy) twice.
export const newTaskId = () => doc(tasks()).id;

interface Write { taskId: string; isNew: boolean; body: Record<string, unknown>; copy: { id: string; body: Record<string, unknown> } | null; createdBy: string }

// The task and its next copy land together or not at all.
async function store({ taskId, isNew, body, copy, createdBy }: Write, live: () => boolean): Promise<void> {
  const exists = (id: string) => getDoc(doc(tasks(), id)).then((d) => d.exists(), () => false);
  const commit = (newTask: boolean, newCopy: boolean) => {
    const batch = writeBatch(firebase().db);
    const put = (id: string, data: Record<string, unknown>, create: boolean) =>
      (create ? batch.set(doc(tasks(), id), { ...data, createdBy, createdAt: serverTimestamp() }) : batch.update(doc(tasks(), id), data));
    put(taskId, body, newTask);
    if (copy) put(copy.id, copy.body, newCopy);
    return batch.commit();
  };
  try {
    await commit(isNew, true);
  } catch (e) {
    // The rules refuse a second create: what an earlier try already added is updated instead.
    const [hasTask, hasCopy] = await Promise.all([isNew && exists(taskId), copy !== null && exists(copy.id)]);
    if (!live() || !(hasTask || hasCopy)) throw e; // not live: the person was told there was no answer, and may have saved again
    await commit(isNew && !hasTask, !hasCopy);
  }
}

// previous: the task as it was, for the history line, and so a repeating task already Done does not spawn another copy.
export async function saveTask(account: Account, input: TaskInput, id?: string, previous?: Task, newId = newTaskId()): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const problem = validateTask(input);
  if (problem) throw new Error(problem);
  const taskId = id ?? newId;
  const next = previous?.status === 'done' ? null : nextOccurrence(input);
  const copy = next && !validateTask(next) && { id: `${newId}-next`, body: stored(account, next) }; // none past the last allowed year
  let live = true;
  const write = store({ taskId, isNew: !id, body: stored(account, input), copy: copy || null, createdBy: account.uid }, () => live);
  const noted = write.then(() => noteSave(account, taskId, input, id ? previous : undefined, copy ? copy.id : '', !id)); // a late write still logs itself
  noted.catch(() => undefined);
  try { await within(write, TASK_WAIT_MS, LATE); } finally { live = false; }
  await within(noted, 5000, '').catch(() => undefined); // already stored: slow notes don't hold up the form
}

async function noteSave(account: Account, taskId: string, input: TaskInput, previous: Task | undefined, copyId: string, isNew: boolean): Promise<void> {
  await logAudit({ action: isNew ? 'task added' : 'task edited', targetType: 'task', targetId: taskId, targetLabel: input.title, details: `${input.committee} · ${input.status}` });
  const saved = { ...input, title: input.title.trim(), notes: input.notes.trim() }; // compare what was stored, not what was typed
  await logHistory(account, taskId, changeSummary(previous ? taskInput(previous) : null, saved));
  if (!copyId) return;
  await logAudit({ action: 'task added', targetType: 'task', targetId: copyId, targetLabel: input.title, details: `${input.committee} · repeat of ${taskId}` });
  await logHistory(account, copyId, `Created as the next copy of “${input.title.trim()}”`);
}

export async function removeTask(task: Task): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await deleteDoc(doc(firebase().db, 'tasks', task.id));
  await clearHistory(task.id);
  await clearHistory(task.id, 'comments');
  await logAudit({ action: 'task deleted', targetType: 'task', targetId: task.id, targetLabel: task.title, details: task.committee });
}

// The rules let history go only after its task is gone, so this runs after the task delete.
async function clearHistory(taskId: string, sub: 'history' | 'comments' = 'history'): Promise<void> {
  try {
    for (let round = 0; round < 20; round += 1) { // 100 at a time, until none are left
      const snap = await getDocs(query(collection(firebase().db, 'tasks', taskId, sub), limit(100)));
      if (snap.empty) return;
      await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
    }
  } catch { /* leftover notes are harmless */ }
}
