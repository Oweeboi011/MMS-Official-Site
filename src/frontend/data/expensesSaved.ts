// The same expense list can be on screen more than once (page, edit form, admin panel): a save in one updates the others.
import type { Expense } from './adminRegistrations';

const SAVED = 'expenses-saved';
interface Saved { store: string; id: string; items: Expense[] }

export const announceExpenses = (store: string, id: string, items: Expense[]) => {
  window.dispatchEvent(new CustomEvent<Saved>(SAVED, { detail: { store, id, items } }));
};

// Returns the unsubscribe function.
export function onExpensesSaved(store: string, id: string, update: (items: Expense[]) => void): () => void {
  const heard = (e: Event) => {
    const { detail } = e as CustomEvent<Saved>;
    if (detail.store === store && detail.id === id) update(detail.items);
  };
  window.addEventListener(SAVED, heard);
  return () => window.removeEventListener(SAVED, heard);
}
