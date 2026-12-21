// Group chat (ADR 0014, 0018): committee rooms (bot, execom, tcom) plus groups an admin makes; each only for its people. Limits mirror firestore.rules.
import { GROUPS } from './contentRights';

export const MAX_TEXT = 2000;
const KEEP_DAYS = 365; // messages carry expireAt; a Firestore TTL policy deletes them after this
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;
export type Reaction = (typeof REACTIONS)[number];

export interface Room { id: string; name: string; kind: 'committee' | 'group'; memberUids: string[] }
export interface Message {
  id: string; uid: string; name: string; text: string; at: number; changed: number; edited: boolean; removed: boolean;
  reactions: Record<string, string>; // uid → emoji, one per person, like Messenger
}
interface Person { groups: string[] }

// Committee rooms need no document: their id is the group key, and the rules check the group.
export const committeeRooms = (p: Person): Room[] =>
  GROUPS.filter(([key]) => p.groups.includes(key)).map(([key, label]) => ({ id: key, name: label, kind: 'committee', memberUids: [] }));

export function validateText(text: string): string {
  const t = text.trim();
  if (!t) return 'Type a message first.';
  if (t.length > MAX_TEXT) return `Keep it under ${MAX_TEXT} characters.`;
  return '';
}

export function validateGroup(name: string, memberUids: readonly string[]): string {
  if (!name.trim()) return 'Give the group a name.';
  if (name.trim().length > 80) return 'Keep the name under 80 characters.';
  if (memberUids.length < 2) return 'Pick at least two people.';
  if (memberUids.length > 100) return 'A group can have at most 100 people.';
  return '';
}

export const expiresAt = (nowMs: number) => new Date(nowMs + KEEP_DAYS * 86_400_000);

export interface ReactionCount { emoji: string; count: number; mine: boolean }
export function reactionCounts(reactions: Record<string, string>, myUid: string): ReactionCount[] {
  const counts = new Map<string, ReactionCount>();
  for (const [uid, emoji] of Object.entries(reactions)) {
    const c = counts.get(emoji) ?? { emoji, count: 0, mine: false };
    counts.set(emoji, { emoji, count: c.count + 1, mine: c.mine || uid === myUid });
  }
  return REACTIONS.flatMap((e) => counts.get(e) ?? []);
}

// Pressing your current reaction again takes it off.
export const nextReaction = (current: string | undefined, pressed: Reaction): Reaction | null => (current === pressed ? null : pressed);

// Messages from the same person within 5 minutes share one header, and a new day gets a divider.
export interface ShownMessage { message: Message; showHeader: boolean; dayLabel: string | null }
const DAY = new Intl.DateTimeFormat('en-PH', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'Asia/Manila' });
export function arrange(messages: readonly Message[]): ShownMessage[] {
  return messages.map((m, i) => {
    const prev = messages[i - 1];
    const day = DAY.format(m.at);
    const newDay = !prev || DAY.format(prev.at) !== day;
    return { message: m, dayLabel: newDay ? day : null, showHeader: newDay || prev.uid !== m.uid || m.at - prev.at > 5 * 60_000 };
  });
}

// Merges a poll's newer page into what is shown, keeping order and replacing edited copies.
export function mergeMessages(shown: readonly Message[], fresh: readonly Message[]): Message[] {
  const byId = new Map(shown.map((m) => [m.id, m]));
  for (const m of fresh) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

// Poll fast while the room is busy, slower once it has been quiet a while.
export const pollDelay = (quietMs: number) => (quietMs < 120_000 ? 4_000 : 15_000);

export const lastChange = (list: readonly Message[], fallback: number) => list.reduce((max, m) => Math.max(max, m.changed), fallback);

// One line under a chat's name in the list: who said what last, or the kind of chat.
export function previewText(room: Room, last: Message | undefined, myUid: string): string {
  if (!last) return room.kind === 'committee' ? 'Committee chat' : 'Group chat';
  const who = last.uid === myUid ? 'You' : last.name.split(' ')[0];
  return `${who}: ${last.removed ? 'Message removed' : last.text}`;
}

// Room list order: unread first, then the newest message, then by name; `text` narrows by room name.
export function orderRooms(rooms: Room[], lastAt: (id: string) => number, isUnread: (id: string) => boolean, text = ''): Room[] {
  const q = text.trim().toLowerCase();
  return rooms
    .filter((r) => !q || r.name.toLowerCase().includes(q))
    .sort((a, b) => Number(isUnread(b.id)) - Number(isUnread(a.id)) || lastAt(b.id) - lastAt(a.id) || a.name.localeCompare(b.name));
}

// Show a length counter once a message is close to the limit.
export const NEAR_LIMIT = Math.floor(MAX_TEXT * 0.9);
