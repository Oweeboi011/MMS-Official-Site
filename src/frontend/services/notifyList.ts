// Admins: who pressed "Notify me when registration opens" on a climb (eventRsvps interested), with their account email.
import { doc, getDoc } from 'firebase/firestore/lite';
import { firebase } from './firebase';
import { loadRsvps } from './eventRsvps';

export interface Waiting { uid: string; name: string; email: string }

export async function loadNotifyList(rsvpId: string): Promise<Waiting[]> {
  const { db } = firebase();
  const uids = (await loadRsvps([rsvpId])).filter((r) => r.status === 'interested').map((r) => r.uid);
  const users = await Promise.all(uids.map(async (uid) => {
    const d = (await getDoc(doc(db, 'users', uid))).data() ?? {};
    return { uid, name: typeof d.name === 'string' ? d.name : '', email: typeof d.email === 'string' ? d.email : '' };
  }));
  return users.sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
}
