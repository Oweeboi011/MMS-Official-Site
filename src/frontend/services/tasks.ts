// tasks: BOT, ExeCom and TCom tracker; groupMembers: who can own a task (rules: firestore.rules, ADR 0012).
import { addDoc, collection, deleteDoc, doc, getDocs, limit, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore/lite';
import { NO_CHANGE, changeSummary, nextOccurrence } from '../data/taskExtras';
import { climbLinks, openTasksFor, taskInput, toTask, validateTask, type Task, type TaskInput } from '../data/tasks';
import { toTemplate, type TaskTemplate, type TemplateRow } from '../data/taskTemplates';
import { logAudit } from './auditLog';
import type { Account } from './auth';
import { firebase } from './firebase';
import { listUsers } from './users';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

const tasks = () => collection(firebase().db, 'tasks');
export const TASK_LIMIT = 500;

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

// previous: the task as it was, for the history line, and so a repeating task already Done does not spawn another copy.
export async function saveTask(account: Account, input: TaskInput, id?: string, previous?: Task): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const problem = validateTask(input);
  if (problem) throw new Error(problem);
  const body = stored(account, input);
  let taskId = id ?? '';
  if (id) await updateDoc(doc(firebase().db, 'tasks', id), body);
  else taskId = (await addDoc(tasks(), { ...body, createdBy: account.uid, createdAt: serverTimestamp() })).id;
  await logAudit({ action: id ? 'task edited' : 'task added', targetType: 'task', targetId: taskId, targetLabel: input.title, details: `${input.committee} · ${input.status}` });
  const saved = { ...input, title: input.title.trim(), notes: input.notes.trim() }; // compare what was stored, not what was typed
  await logHistory(account, taskId, changeSummary(previous ? taskInput(previous) : null, saved));
  const next = previous?.status === 'done' ? null : nextOccurrence(input);
  if (!next) return;
  const copy = await addDoc(tasks(), { ...stored(account, next), createdBy: account.uid, createdAt: serverTimestamp() });
  await logAudit({ action: 'task added', targetType: 'task', targetId: copy.id, targetLabel: next.title, details: `${next.committee} · repeat of ${taskId}` });
  await logHistory(account, copy.id, `Created as the next copy of “${input.title.trim()}”`);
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
