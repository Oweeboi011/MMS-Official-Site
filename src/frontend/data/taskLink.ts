// Tasks #6: a link that opens the tracker with the same filters and search ("Assigned to me" shared as a link).
import { UNASSIGNED, type TaskView } from './tasks';

const SORTS: TaskView['sort'][] = ['due', 'title', 'status', 'committee', 'priority'];
const KEYS = { committee: 'committee', status: 'status', ownerUid: 'owner', sort: 'sort' } as const;

export function viewLink(origin: string, view: TaskView, q: string, myUid: string): string {
  const p = new URLSearchParams();
  if (view.committee) p.set('committee', view.committee);
  if (view.status) p.set('status', view.status);
  if (view.ownerUid) p.set('owner', view.ownerUid === myUid ? 'me' : view.ownerUid); // "me" means whoever opens it
  if (view.sort !== 'due') p.set('sort', view.sort);
  if (q.trim()) p.set('q', q.trim());
  const query = p.toString();
  const suffix = query ? `?${query}` : '';
  return `${origin}/admin/tasks${suffix}`;
}

// What a link asks for; null when it carries no filters. "me" becomes the reader's own uid.
export function linkedView(p: URLSearchParams, myUid: string): { view: Partial<TaskView>; q: string } | null {
  if (!Object.values(KEYS).some((k) => p.has(k)) && !p.has('q')) return null;
  const owner = p.get('owner') ?? '';
  const OWNER: Record<string, string> = { me: myUid, none: UNASSIGNED };
  const sort = p.get('sort') as TaskView['sort'] | null;
  return {
    view: { committee: p.get('committee') ?? '', status: p.get('status') ?? '', ownerUid: OWNER[owner] ?? owner, sort: sort && SORTS.includes(sort) ? sort : 'due' },
    q: p.get('q') ?? '',
  };
}
