import { manilaYear } from '../lib/manila';

interface RoleDefinition { title: string; aliases: string[] }

const roles: Record<string, RoleDefinition[]> = {
  execom: [
    { title: 'President', aliases: ['president'] },
    { title: 'Vice President', aliases: ['vice president', 'vp'] },
    { title: 'Secretary', aliases: ['secretary'] },
    { title: 'Treasurer', aliases: ['treasurer'] },
    { title: 'Public Relations Officer (PRO)', aliases: ['pro', 'public relations officer', 'public relations officer pro'] },
  ],
  tcomm: [
    { title: 'Training Committee Chairman (TCC)', aliases: ['tcc', 'chairman', 'chair', 'training committee chairman', 'training committee chairman tcc'] },
    { title: 'Assistant Training Committee Chairman (ATCC)', aliases: ['atcc', 'assistant chairman', 'assistant chair', 'assistant training committee chairman', 'assistant training committee chairman atcc'] },
    { title: 'Training Finance Officer (TFO)', aliases: ['tfo', 'finance officer', 'training finance officer', 'training finance officer tfo'] },
  ],
  // Each training batch's own officers (owner 2026-12-21); title only, no extra site access.
  batch: [
    { title: 'Batch Coordinator (BC)', aliases: ['bc', 'batch coordinator', 'batch coordinator bc', 'coordinator'] },
    { title: 'Assistant Batch Coordinator (ABC)', aliases: ['abc', 'assistant batch coordinator', 'assistant batch coordinator abc', 'assistant coordinator'] },
    { title: 'Secretary', aliases: ['secretary'] },
    { title: 'Treasurer', aliases: ['treasurer'] },
    { title: 'Public Relations Officer (PRO)', aliases: ['pro', 'public relations officer', 'public relations officer pro'] },
  ],
};

export const rankedTitles = (body: string): string[] => (roles[body] ?? []).map((r) => r.title);

const normalized = (role: string) => role.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const indexOf = (body: string, role: string) => (roles[body] ?? []).findIndex((item) => item.aliases.includes(normalized(role)));

export function leadershipRoleTitle(body: string, role: string): string {
  return roles[body]?.[indexOf(body, role)]?.title ?? role;
}

export function leadershipRoleRank(body: string, role: string): number {
  const index = indexOf(body, role);
  return index < 0 ? (roles[body]?.length ?? 0) : index;
}

export function leadershipTermStatus(term: string, current: boolean, year = manilaYear(new Date())): 'current' | 'past' | 'future' {
  const match = /^(\d{4})(?:\s*[-–—]\s*(\d{4}))?$/.exec(term.trim());
  if (match) {
    const start = Number(match[1]);
    const end = Number(match[2] ?? match[1]);
    if (start <= end) {
      if (year < start) return 'future';
      if (year > end) return 'past';
    }
  }
  return current ? 'current' : 'past';
}
