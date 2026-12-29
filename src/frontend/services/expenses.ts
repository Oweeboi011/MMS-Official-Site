// Actual costs per climb or Training record (climbExpenses) and per other calendar event (eventExpenses, keyed by its entry id).
import { doc, getDoc, runTransaction, serverTimestamp, type DocumentSnapshot, type Transaction } from 'firebase/firestore/lite';
import type { Expense } from '../data/adminRegistrations';
import { legacyExpenses } from '../data/expenseRows';
import { logAudit } from './auditLog';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

export type ExpenseStore = 'climbExpenses' | 'eventExpenses';

function linesOf(snap: DocumentSnapshot): Expense[] {
  const items: unknown = snap.data()?.items;
  return (Array.isArray(items) ? (items as Record<string, unknown>[]) : []).map((i) => ({ label: String(i.label ?? ''), amount: Number(i.amount) || 0, ...(typeof i.session === 'string' && i.session.trim() && { session: i.session.trim() }), ...(Number(i.budget) > 0 && { budget: Number(i.budget) }), ...(typeof i.note === 'string' && i.note && { note: i.note }) })).filter((i) => i.label);
}

export async function loadExpenses(id: string, store: ExpenseStore = 'climbExpenses'): Promise<Expense[]> {
  return linesOf(await getDoc(doc(firebase().db, store, id)));
}

// Old public expense lines join the event's private ones in the save that removes them from the event. Returns the write: a transaction reads first.
export async function moveLegacyExpenses(tx: Transaction, entryId: string, text?: string): Promise<() => void> {
  const legacy = legacyExpenses(text);
  if (!legacy.length) return () => undefined;
  const ref = doc(firebase().db, 'eventExpenses', entryId);
  const items = [...linesOf(await tx.get(ref)), ...legacy];
  return () => { tx.set(ref, { items, updatedAt: serverTimestamp() }); };
}

// `before`: the lines the editor started from; a save never overwrites someone else's newer ones.
export async function saveExpenses(id: string, items: Expense[], before: Expense[], store: ExpenseStore = 'climbExpenses') {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const { db } = firebase();
  const ref = doc(db, store, id);
  await runTransaction(db, async (tx) => {
    if (JSON.stringify(linesOf(await tx.get(ref))) !== JSON.stringify(before)) throw new Error('Someone else changed these expenses. Reload the page, then enter your change again.');
    tx.set(ref, { items, updatedAt: serverTimestamp() }, { merge: true });
  });
  await logAudit({ action: 'expenses saved', targetType: store === 'eventExpenses' ? 'content' : 'climb', targetId: id, details: `${items.length} line(s)` });
}
