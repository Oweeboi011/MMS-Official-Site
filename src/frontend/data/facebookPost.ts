// Facebook lets no outside app post to a group (Groups API ended 2024): admins copy this text, open a group and paste it.
import { manilaDay } from '../lib/manila';
import type { ClimbDetail } from './climbDetail';
import type { CalendarEvent } from '../lib/monthGrid';
import { climbAudience } from './climbs';
import { canRegister } from './eventRsvp';

type Doc = Record<string, unknown>;
export interface FacebookGroup { name: string; url: string }

// Owner 2027-01-01; replaced as soon as Site settings lists any.
const DEFAULT_GROUPS = ['https://www.facebook.com/groups/459827210733811', 'https://www.facebook.com/groups/1045118335984744'];

// A group's address or the link its Share button gives, without tracking; null when it isn't a Facebook group.
export function groupUrl(raw: unknown): string | null {
  const m = /^https:\/\/(?:(?:www|m|web)\.)?facebook\.com\/(groups|share\/g)\/([^\s/?#]+)/.exec(String(raw ?? '').trim());
  return m && `https://www.facebook.com/${m[1]}/${m[2]}`;
}

// null = Site settings still loading: show no groups rather than ones since replaced.
export function facebookGroups(saved: Doc[] | null): FacebookGroup[] {
  if (!saved) return [];
  const rows = saved.flatMap((r) => { const url = groupUrl(r.url); return url ? [{ name: String(r.name ?? '').trim(), url }] : []; });
  const groups = rows.length ? rows : DEFAULT_GROUPS.map((url) => ({ name: '', url }));
  return groups.map((g, i) => ({ url: g.url, name: g.name || `group ${i + 1}` }));
}

const post = (lines: (string | false | undefined)[], link: string) => [...lines.filter(Boolean), '', link].join('\n');

export type PostClimb = Pick<ClimbDetail, 'title' | 'dates' | 'location' | 'type' | 'status' | 'over' | 'cancelled' | 'postponed' | 'start' | 'end'>;

// Owner 2027-01-02: while registration is open, say that both happen on the site.
const ON_SITE = ['📝 Register on the MMS site', '💳 Any payments are done on the site after you register'];
const linkLabel = (join: boolean) => (join ? 'Details and registration' : 'Details');

// A finished climb or event gets a recap: no invitation.
const DONE = '✅ Completed';

// A recap can be years old, and climb dates carry no year.
const datesOf = (c: PostClimb) => {
  const last = c.end ?? c.start;
  return c.over && last && !/\d{4}/.test(c.dates) ? `${c.dates}, ${manilaDay(last).slice(0, 4)}` : c.dates;
};

// null: cancelled or postponed, nothing sure to announce.
export function climbPost(c: PostClimb, url: string): string | null {
  if (c.cancelled || c.postponed) return null;
  const join = canRegister(c as ClimbDetail);
  return post([`🏔️ ${c.title}`, `📅 ${datesOf(c)}`, c.location && `📍 ${c.location}`, c.over ? DONE : `👥 ${climbAudience(c)}`, ...(join ? ON_SITE : [])], `${linkLabel(join)}: ${url}`);
}

export const eventPost = (e: Pick<CalendarEvent, 'title' | 'detail' | 'course'>, when: string, url: string, { membersOnly = e.course === 'bmcm', past = false, join = false } = {}): string => post([
  `📌 ${e.title}`, `📅 ${when}`, e.detail && `📍 ${e.detail}`, past ? DONE : membersOnly && '👥 MMS members only', ...(join ? ON_SITE : []),
], `${linkLabel(join)}: ${url}`);
