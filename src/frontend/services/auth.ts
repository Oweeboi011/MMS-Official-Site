import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { cleanGroups } from '../data/contentRights';
import { firebase } from './firebase';
import { setSignedInHint } from '../lib/signedInHint';
import { toMembership, type Membership } from '../data/membership';

export interface Account {
  uid: string;
  email: string;
  role: string;
  emailVerified: boolean;
  name?: string; // the sign-in profile's display name, used to start a registration
  groups?: string[]; // BOT, ExeCom, TCom (users/{uid}.groups): what content they may submit
  profileName?: string; // users/{uid}.name: the sender name chat shows (the rules check it)
  membership?: Membership; // set by admins: member or guest, stage, member since
}

const fromProfile = (d: Record<string, unknown>) => ({ role: String(d.role ?? 'member'), groups: cleanGroups(d.groups), profileName: typeof d.name === 'string' ? d.name : '', membership: toMembership(d, new Date()) });

// First sign-in creates users/{uid}, role 'member' = any account (old-app value), not MMS membership.
// Guests and members alike; registrations.memberType sets the fee. Admins are set in the console.
async function profileOf(user: User): Promise<{ role: string; groups: string[]; profileName: string; membership?: Membership }> {
  const { db } = firebase();
  const ref = doc(db, 'users', user.uid);
  const snap = await getDoc(ref);
  if (snap.exists()) return fromProfile(snap.data());
  try {
    await setDoc(ref, { role: 'member', email: user.email ?? '', name: user.displayName ?? '', createdAt: serverTimestamp() });
    return { role: 'member', groups: [], profileName: user.displayName ?? '' };
  } catch (e) {
    // Another tab created it first (rules then refuse a second createdAt): use that profile.
    if ((e as { code?: string }).code !== 'permission-denied') throw e;
    const again = await getDoc(ref);
    if (again.exists()) return fromProfile(again.data());
    throw e;
  }
}

export function watchAccount(onChange: (account: Account | null) => void, onError: (e: Error) => void) {
  let latest = 0; // a slow role lookup must not overwrite a later sign-out or account switch
  const stop = onAuthStateChanged(firebase().auth, (user) => {
    const call = ++latest;
    // Signed in: the hint waits for the role, so an admin's hint never flips to member (that unmounts admin pop-ups).
    if (!user) { setSignedInHint(false); return onChange(null); }
    profileOf(user)
      .then(({ role, groups, profileName, membership }) => {
        if (call !== latest) return;
        setSignedInHint(true, role, groups.length > 0, groups.includes('execom'), membership?.accountType === 'member');
        onChange({ uid: user.uid, email: user.email ?? '', role, emailVerified: user.emailVerified, name: user.displayName ?? '', groups, profileName, membership });
      })
      .catch((e: Error) => { if (call === latest) onError(e); });
  });
  return () => { latest++; stop(); };
}

// The signed-in account once, with its role (for one-off actions like removing an event).
export function currentAccount(): Promise<Account | null> {
  return new Promise((resolve, reject) => {
    const stop = watchAccount((a) => { setTimeout(() => stop()); resolve(a); }, reject);
  });
}

export const signInWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(firebase().auth, email, password);
// New email accounts get a verification link right away (Google accounts are already verified).
export async function signUpWithEmail(email: string, password: string) {
  const cred = await createUserWithEmailAndPassword(firebase().auth, email, password);
  await sendEmailVerification(cred.user).catch(() => undefined); // the banner offers a resend
  return cred;
}
export async function resendVerification(): Promise<void> {
  const user = firebase().auth.currentUser;
  if (user && !user.emailVerified) await sendEmailVerification(user);
}
export const signInWithGoogle = () => signInWithPopup(firebase().auth, new GoogleAuthProvider());
export const resetPassword = (email: string) => sendPasswordResetEmail(firebase().auth, email);
export const signOut = () => firebaseSignOut(firebase().auth);
