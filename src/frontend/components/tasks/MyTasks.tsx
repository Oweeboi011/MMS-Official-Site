import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { openItemsFor } from '../../data/taskChecklist';
import { STATUSES, canUseTasks, isOverdue, manilaToday, myOpenTasks, type Task } from '../../data/tasks';
import type { Account } from '../../services/auth';
import { loadTasks } from '../../services/tasks';
import DueNote from './DueNote';

const statusLabel = (s: Task['status']) => STATUSES.find(([k]) => k === s)?.[1] ?? s;
const myItems = (t: Task, uid: string) => openItemsFor(t.checklist, uid).map((i) => i.text).join(', ');

// Profile: the person's unfinished tasks and open checklist items; each opens on the Tasksboard. Only officers can read tasks.
export default function MyTasks({ account }: { account: Account }) {
  const officer = canUseTasks({ role: account.role, groups: account.groups ?? [] });
  const [tasks, setTasks] = useState<Task[] | null>(null);
  useEffect(() => {
    if (!officer) return undefined;
    let current = true;
    void loadTasks().then((all) => { if (current) setTasks(myOpenTasks(all, account.uid)); }, () => { if (current) setTasks([]); });
    return () => { current = false; };
  }, [officer, account.uid]);
  if (!officer || tasks === null) return null;
  const today = manilaToday();
  return (
    <section className="register-section aside-card" aria-label="My tasks">
      <h2>My tasks</h2>
      {tasks.length === 0 ? <p className="climb-muted">Nothing assigned to you right now.</p> : (
        <ul className="plain-list">
          {tasks.map((t) => (
            <li key={t.id}>
              <Link to={`/admin/tasks?task=${t.id}`}>{t.title}</Link> <small>{statusLabel(t.status)}{isOverdue(t, today) ? ' · Overdue' : ''}{t.ownerUid !== account.uid && ` · Your checklist: ${myItems(t, account.uid)}`}</small><DueNote task={t} today={today} />
            </li>
          ))}
        </ul>
      )}
      <p><Link to="/admin/tasks">Open the Tasksboard</Link></p>
    </section>
  );
}
