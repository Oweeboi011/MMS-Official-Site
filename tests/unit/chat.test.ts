import { describe, expect, it } from 'vitest';
import {
  NEAR_LIMIT, arrange, committeeRooms, orderRooms, expiresAt, lastChange, mergeMessages, nextReaction, pollDelay, previewText, reactionCounts, validateGroup, validateText, type Message,
} from '../../src/frontend/data/chat';

const msg = (id: string, uid: string, at: number, extra: Partial<Message> = {}): Message =>
  ({ id, uid, name: `Name ${uid}`, text: `hi ${id}`, at, changed: at, edited: false, removed: false, reactions: {}, ...extra });
const T = Date.UTC(2026, 11, 1, 2, 0); // 10:00 Manila

describe('chat rooms', () => {
  it('gives committee rooms only to that committee, admins included', () => {
    expect(committeeRooms({ groups: ['tcom'] }).map((r) => r.id)).toEqual(['tcom']);
    expect(committeeRooms({ groups: [] })).toEqual([]); // admins too: no committee, no committee room
  });
  it('previews the last message with who said it', () => {
    const room = { id: 'g', name: 'Pulag team', kind: 'group' as const, memberUids: [] };
    expect(previewText(room, undefined, 'me')).toBe('Group chat');
    expect(previewText(room, msg('1', 'me', T), 'me')).toBe('You: hi 1');
    expect(previewText(room, msg('1', 'b', T, { name: 'Ben Reyes', removed: true }), 'me')).toBe('Ben: Message removed');
  });
});

describe('chat messages', () => {
  it('checks text and group input', () => {
    expect(validateText('  ')).toBe('Type a message first.');
    expect(validateText('x'.repeat(2001))).toMatch(/under 2000/);
    expect(validateText('hello')).toBe('');
    expect(validateGroup('', ['a', 'b'])).toBe('Give the group a name.');
    expect(validateGroup('Team', ['a'])).toBe('Pick at least two people.');
    expect(validateGroup('Team', ['a', 'b'])).toBe('');
  });
  it('expires a message after a year', () => {
    expect(expiresAt(T).getTime() - T).toBe(365 * 86_400_000);
  });
  it('shows one header per run of messages and a divider per day', () => {
    const shown = arrange([msg('1', 'a', T), msg('2', 'a', T + 60_000), msg('3', 'b', T + 120_000), msg('4', 'b', T + 86_400_000)]);
    expect(shown.map((s) => s.showHeader)).toEqual([true, false, true, true]);
    expect(shown.map((s) => s.dayLabel !== null)).toEqual([true, false, false, true]);
    expect(arrange([msg('1', 'a', T), msg('2', 'a', T + 6 * 60_000)])[1].showHeader).toBe(true);
  });
  it('merges polled changes in order and replaces edited copies', () => {
    const merged = mergeMessages([msg('1', 'a', T), msg('2', 'a', T + 10)], [msg('2', 'a', T + 10, { text: 'fixed', edited: true }), msg('3', 'b', T + 20)]);
    expect(merged.map((m) => [m.id, m.text])).toEqual([['1', 'hi 1'], ['2', 'fixed'], ['3', 'hi 3']]);
    expect(lastChange(merged, 0)).toBe(T + 20);
  });
  it('counts reactions in a fixed order and toggles mine off', () => {
    expect(reactionCounts({ a: '❤️', b: '👍', me: '👍' }, 'me')).toEqual([{ emoji: '👍', count: 2, mine: true }, { emoji: '❤️', count: 1, mine: false }]);
    expect(nextReaction('👍', '👍')).toBeNull();
    expect(nextReaction(undefined, '😂')).toBe('😂');
  });
  it('polls fast while busy and slower when quiet', () => {
    expect(pollDelay(10_000)).toBe(4_000);
    expect(pollDelay(300_000)).toBe(15_000);
  });

  it('orders chats unread first, then newest message, and finds by name', () => {
    const room = (id: string, name: string) => ({ id, name, kind: 'group' as const, memberUids: [] });
    const rooms = [room('a', 'BOT'), room('b', 'TCom'), room('c', 'Climb crew'), room('d', 'ExeCom')];
    const at: Record<string, number> = { a: 5, b: 9, c: 1 };
    const ids = (text = '') => orderRooms([...rooms], (id) => at[id] ?? 0, (id) => id === 'c', text).map((r) => r.id);
    expect(ids()).toEqual(['c', 'b', 'a', 'd']);
    expect(ids('com')).toEqual(['b', 'd']);
    expect(NEAR_LIMIT).toBeLessThan(2000);
  });
});
