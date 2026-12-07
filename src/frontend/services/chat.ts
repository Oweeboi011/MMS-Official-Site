// chatRooms + chatRooms/{id}/messages (rules: firestore.rules, ADR 0014). Lite SDK, polled; no live listener (bundle budget).
import { Timestamp, addDoc, collection, deleteDoc, deleteField, doc, getDocs, limit, orderBy, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore/lite';
import { expiresAt, type Message, type Reaction, type Room } from '../data/chat';
import type { Account } from './auth';
import { firebase } from './firebase';

const rooms = () => collection(firebase().db, 'chatRooms');
const messages = (roomId: string) => collection(firebase().db, 'chatRooms', roomId, 'messages');
const millis = (v: unknown) => (v instanceof Timestamp ? v.toMillis() : 0);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function toMessage(id: string, d: Record<string, unknown>): Message {
  const r = d.reactions && typeof d.reactions === 'object' ? (d.reactions as Record<string, unknown>) : {};
  return {
    id, uid: str(d.uid), name: str(d.name) || 'Someone', text: str(d.text), at: millis(d.createdAt) || Date.now(), changed: millis(d.updatedAt),
    edited: d.edited === true, removed: d.removed === true,
    reactions: Object.fromEntries(Object.entries(r).filter((e): e is [string, string] => typeof e[1] === 'string')),
  };
}

const uidList = (v: unknown) => (Array.isArray(v) ? v.filter((u): u is string => typeof u === 'string') : []);

export async function loadGroupRooms(account: Account): Promise<Room[]> {
  const q = account.role === 'admin' ? query(rooms(), limit(200)) : query(rooms(), where('memberUids', 'array-contains', account.uid), limit(200));
  return (await getDocs(q)).docs
    .map((d): Room => ({ id: d.id, name: str(d.data().name), kind: 'group', memberUids: uidList(d.data().memberUids) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function saveGroup(account: Account, input: { id?: string; name: string; memberUids: string[] }): Promise<string> {
  const ref = input.id ? doc(rooms(), input.id) : doc(rooms());
  await setDoc(ref, { name: input.name.trim(), memberUids: input.memberUids, createdBy: account.uid, updatedAt: serverTimestamp() });
  return ref.id;
}

export const deleteGroup = (id: string) => deleteDoc(doc(rooms(), id));

// The newest page, oldest first.
export async function loadLatest(roomId: string, max = 60): Promise<Message[]> {
  const snap = await getDocs(query(messages(roomId), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map((d) => toMessage(d.id, d.data())).reverse();
}

// Everything written (sent, edited, removed, reacted) since the last poll.
export async function loadChanged(roomId: string, sinceMs: number): Promise<Message[]> {
  const snap = await getDocs(query(messages(roomId), where('updatedAt', '>', Timestamp.fromMillis(sinceMs)), orderBy('updatedAt'), limit(100)));
  return snap.docs.map((d) => toMessage(d.id, d.data()));
}

export async function sendMessage(roomId: string, account: Account, text: string): Promise<void> {
  await addDoc(messages(roomId), {
    uid: account.uid, name: account.profileName || account.email.split('@')[0], text: text.trim(), createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    expireAt: Timestamp.fromDate(expiresAt(Date.now())), edited: false, removed: false, reactions: {},
  });
}

export const editMessage = (roomId: string, id: string, text: string) =>
  updateDoc(doc(messages(roomId), id), { text: text.trim(), edited: true, removed: false, updatedAt: serverTimestamp() });

export const removeMessage = (roomId: string, id: string, mine: boolean) =>
  updateDoc(doc(messages(roomId), id), mine
    ? { text: '', edited: false, removed: true, updatedAt: serverTimestamp() }
    : { text: '', removed: true, updatedAt: serverTimestamp() });

export const react = (roomId: string, id: string, uid: string, emoji: Reaction | null) =>
  updateDoc(doc(messages(roomId), id), { [`reactions.${uid}`]: emoji ?? deleteField(), updatedAt: serverTimestamp() });
