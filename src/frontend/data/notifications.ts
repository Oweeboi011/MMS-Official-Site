// #148 in-app notifications written by the functions (old app links mapped to this site's routes).
type Doc = Record<string, unknown>;
const str = (v: unknown) => (typeof v === 'string' ? v : '');

export interface Notice { id: string; title: string; message: string; link: string; read: boolean; createdAt: number }

const OWN_PAGES = new Set(['/account/details', '/admin/closeouts']);

// Old app paths → ADR 0008 routes. Unknown paths fall back to My Climbs.
export function siteLink(old: string): string {
  if (OWN_PAGES.has(old)) return old;
  if (/^\/event\/[\w-]+$/.test(old)) return old.replace('/event/', '/climbs/');
  if (/^\/feedback\/[\w-]+$/.test(old) || old.startsWith('/my-registrations')) return '/account/climbs';
  if (/^\/admin\/climbs\/[\w-]+$/.test(old)) return old;
  const task = /^\/(?:account\/|admin\/)?tasks(\?task=[\w-]+)?$/.exec(old); // older notices: /account/tasks
  if (task) return `/admin/tasks${task[1] ?? ''}`;
  if (old.startsWith('/admin')) return '/admin/registrations';
  return '/account/climbs';
}

const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);

export function toNotice(id: string, d: Doc): Notice {
  return { id, title: str(d.title) || 'Update', message: str(d.message), link: siteLink(str(d.link)), read: d.read === true, createdAt: millis(d.createdAt) };
}

// Newest first, grouped under a Manila day heading: "Today", "Yesterday", then "Dec 18".
export function byDay(items: Notice[], now = Date.now()): { day: string; items: Notice[] }[] {
  const key = (ms: number) => new Date(ms).toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
  const label = (ms: number) => {
    if (!ms) return 'Earlier';
    if (key(ms) === key(now)) return 'Today';
    if (key(ms) === key(now - 86400000)) return 'Yesterday';
    return new Date(ms).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
  };
  const groups: { day: string; items: Notice[] }[] = [];
  for (const n of [...items].sort((a, b) => b.createdAt - a.createdAt)) {
    const day = label(n.createdAt);
    if (groups.at(-1)?.day === day) groups.at(-1)?.items.push(n);
    else groups.push({ day, items: [n] });
  }
  return groups;
}
