// The Leadership position form in Admin → Users. Own file: only that page loads it.
import { manilaYear } from '../lib/manila';
import { leadershipRoleRank, leadershipRoleTitle, leadershipTermStatus, rankedTitles } from './leadershipRoles';
import { TRIBES } from './memberDetails';
import { column, order, type CollectionSpec, type FormValues } from './siteSchemas';

const BODIES: Record<string, string> = { execom: 'Executive Committee (ExeCom)', tcomm: 'Training Committee (TCom)', bot: 'Board of Trustees (BOT)', appointed: 'Appointed (Financial Auditor, Tribe Representative)', batch: 'Batch officers (profiles only, not on Leadership)' };

const SHOWN_UNDER = { current: 'current officers', past: 'past officers', future: 'Upcoming leaders' };
const STATUS = { current: 'Current', past: 'Past', future: 'Upcoming' };
const termOf = (v: FormValues) => String(v.term ?? '').trim();

// The term's years decide; the tick counts only while the term runs (it is hidden otherwise).
function servingNow(v: FormValues): boolean {
  const byYears = leadershipTermStatus(termOf(v), true);
  return byYears === 'current' ? v.current === true : byYears === 'future';
}

// Where a position will appear, as it is filled in.
function leadershipSummary(v: FormValues): string {
  const body = String(v.body ?? '');
  const role = String(v.role ?? '').trim();
  if (!body || !role) return 'Choose a committee and a position to see where it will appear.';
  const where = body === 'batch' ? 'On their profile only' : `On Leadership, under ${SHOWN_UNDER[leadershipTermStatus(termOf(v), v.current === true)]}`;
  return `${where}: ${[v.name, leadershipRoleTitle(body, role), termOf(v)].filter(Boolean).join(' · ')}`;
}

// No set order among these; offered as quick picks only.
const otherTitles: Record<string, string[]> = { bot: ['Trustee'], appointed: ['Financial Auditor', ...TRIBES.map(([, name]) => `Tribe Representative (${name})`)] };

const titlesOf = (body: string) => otherTitles[body] ?? rankedTitles(body);

// This year's term, or one that starts or ended around it.
const termPicks = () => {
  const year = manilaYear(new Date());
  return [year - 1, year, year + 1].map(String);
};

// Leadership posts (public /about/leadership). Edited per account in Admin → Users (MMS roles), not Site content.
export function leadershipSpec(uid: string, name: string): CollectionSpec {
  return {
    id: 'officers', label: 'Leadership positions', newTitle: 'Add leadership position', small: { add: 'Add position', summary: leadershipSummary }, titleField: 'role', where: { field: 'uid', value: uid }, defaults: { uid, name },
    columns: [column('Position', 'role'), { label: 'Committee', get: (d) => BODIES[String(d.body)] ?? String(d.body ?? '') }, column('Term', 'term'), { label: 'Status', get: (d) => STATUS[leadershipTermStatus(String(d.term ?? ''), d.current === true)] }],
    fields: [
      { key: 'body', label: 'Committee', kind: 'select', required: true, options: Object.keys(BODIES), optionLabels: BODIES, clears: 'role' },
      { key: 'role', label: 'Position', kind: 'text', required: true, max: 120, hint: 'Pick one or type another.', picks: (v) => titlesOf(String(v.body)), showIf: (v) => Boolean(v.body) },
      { key: 'batch', label: 'Batch year', kind: 'text', max: 4, hint: 'The training batch they serve, e.g. 2025.', showIf: (v) => v.body === 'batch' },
      { key: 'term', label: 'Term', kind: 'text', max: 40, hint: 'A year or a range, e.g. 2026 or 2025–2027.', picks: termPicks },
      { key: 'current', label: 'Serving now', kind: 'bool', defaultOn: true, hint: 'Untick if they stepped down before the term ended.', showIf: (v) => leadershipTermStatus(termOf(v), true) === 'current' },
      { key: 'name', label: 'Name shown on Leadership', kind: 'text', required: true, max: 120, hint: 'Filled from the account; change only if they go by another name.' },
      { key: 'uid', label: 'MMS account', kind: 'text', max: 128, showIf: () => false },
      { ...order, showIf: () => false },
    ],
    derive: (v) => ({ ...v, current: servingNow(v), order: String(leadershipRoleRank(String(v.body), String(v.role)) + 1) }),
    check: (v) => {
      if (v.body === 'batch' && !/^\d{4}$/.test(String(v.batch ?? '').trim())) return 'Batch officers need their batch year, e.g. 2025.';
      return v.current !== true && !String(v.term ?? '').trim() ? 'Enter the term they served, or tick Serving now.' : null;
    },
  };
}
