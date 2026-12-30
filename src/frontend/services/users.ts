// #135 admin user management: list accounts and set roles (rules: admins update any users/{uid} except
// canEmailMembers / createdAt; the syncAdminClaim trigger mirrors role into the token claim).
import { getFunctions, httpsCallable } from 'firebase/functions';
import { collection, doc, getDoc, getDocs, limit, query, runTransaction, serverTimestamp, updateDoc, where, writeBatch } from 'firebase/firestore/lite';
import { toMyClimb, newestFirst, type MyClimb } from '../data/myClimbs';
import { cleanGroups } from '../data/contentRights';
import { membershipLabel, toMembership, type Membership } from '../data/membership';
import type { DirectoryClimb } from '../data/memberDirectory';
import type { SignInInfo, UserRow } from '../data/users';
import { logAudit } from './auditLog';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';
import { readAll } from './pagedRead';


function toUserRow(uid: string, v: Record<string, unknown>, now: Date): UserRow {
  const created = v.createdAt && typeof v.createdAt === 'object' && 'toMillis' in v.createdAt ? (v.createdAt as { toMillis: () => number }).toMillis() : 0;
  return { uid, email: String(v.email ?? ''), name: String(v.name ?? v.displayName ?? ''), nickname: typeof v.nickname === 'string' ? v.nickname : '', role: String(v.role ?? 'member'), createdAt: created, addedBy: String(v.addedBy ?? ''), canEmailMembers: v.canEmailMembers === true, groups: cleanGroups(v.groups), membership: toMembership(v, now) };
}

export async function listUsers(): Promise<UserRow[]> {
  const snap = await getDocs(query(collection(firebase().db, 'users'), limit(500)));
  const now = new Date();
  return snap.docs.map((d) => toUserRow(d.id, d.data(), now)).sort((a, b) => a.email.localeCompare(b.email));
}

// One account (rules: admins, or the person). null when it's gone.
export async function loadUser(uid: string): Promise<UserRow | null> {
  const snap = await getDoc(doc(firebase().db, 'users', uid));
  return snap.exists() ? toUserRow(uid, snap.data(), new Date()) : null;
}

export type SiteRole = 'member' | 'contributor' | 'admin';
export async function setRole(uid: string, role: SiteRole, label = ''): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await updateDoc(doc(firebase().db, 'users', uid), { role, updatedAt: serverTimestamp() });
  await logAudit({ action: 'role changed', targetType: 'user', targetId: uid, targetLabel: label, details: role });
}

export async function setNickname(uid: string, nickname: string, label = ''): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await updateDoc(doc(firebase().db, 'users', uid), { nickname: nickname.trim().slice(0, 60), updatedAt: serverTimestamp() });
  await logAudit({ action: 'nickname changed', targetType: 'user', targetId: uid, targetLabel: label, details: nickname.trim() });
}

// Admin only (rules): account type, stage, member-since. Guests carry no stage or year.
export async function setMembership(uid: string, m: Membership, label = ''): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await updateDoc(doc(firebase().db, 'users', uid), { accountType: m.accountType, membershipStage: m.stage, memberSince: m.memberSince, memberNo: m.memberNo, updatedAt: serverTimestamp() });
  await logAudit({ action: 'membership changed', targetType: 'user', targetId: uid, targetLabel: label, details: membershipLabel(m) });
}

// Also keeps groupMembers (the task owner list) in step, in one batch (ADR 0012).
export async function setGroups(uid: string, groups: string[], label = '', name = ''): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const clean = cleanGroups(groups);
  const { db } = firebase();
  const batch = writeBatch(db);
  batch.update(doc(db, 'users', uid), { groups: clean, updatedAt: serverTimestamp() });
  const member = doc(db, 'groupMembers', uid);
  if (clean.length > 0) batch.set(member, { name: name.trim() || 'Unnamed member', groups: clean, updatedAt: serverTimestamp() });
  else batch.delete(member);
  await batch.commit();
  await logAudit({ action: 'groups changed', targetType: 'user', targetId: uid, targetLabel: label, details: clean.join(', ') || 'none' });
}

const callable = <I, O>(name: string) => httpsCallable<I, O>(getFunctions(firebase().app, 'asia-southeast1'), name);

// createUser callable: makes the Auth account + users doc; its welcome email needs Brevo (item 8), so emailSent may be false.
export async function createAccount(email: string, displayName: string): Promise<{ uid: string; emailSent: boolean }> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const { data } = await callable<{ email: string; displayName: string }, { uid: string; emailSent: boolean }>('createUser')({ email: email.trim(), displayName: displayName.trim() });
  await logAudit({ action: 'account created', targetType: 'user', targetId: data.uid, targetLabel: email });
  return data;
}

// Sign-in details from Firebase Auth (admins). Empty when the callable is unavailable (emulator, read-only copy).
export async function loadSignInInfo(): Promise<SignInInfo[]> {
  const { data } = await callable<Record<string, never>, { accounts: SignInInfo[] }>('listSignInInfo')({});
  return data.accounts;
}

// Blocks or allows sign-in; nothing is deleted (Users #14). The function signs them out and writes the audit entry.
export async function setDisabled(uid: string, disabled: boolean): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await callable<{ uid: string; disabled: boolean }, { success: boolean }>('setAccountDisabled')({ uid, disabled });
}

// deleteUserAccount callable: removes the Auth account and profile (it refuses your own).
export async function deleteAccount(uid: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await callable<{ uid: string }, { success: boolean }>('deleteUserAccount')({ uid });
}

// An admin explicitly links a walk-in to a verified account.
export async function linkWalkIn(registrationId: string, uid: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const db = firebase().db;
  await runTransaction(db, async (tx) => {
    const ref = doc(db, 'registrations', registrationId);
    const [registration, account] = await Promise.all([tx.get(ref), tx.get(doc(db, 'users', uid))]);
    if (!registration.exists() || registration.data().userId) throw new Error('This registration is no longer an unlinked walk-in.');
    if (!account.exists() || typeof account.data().email !== 'string' || !account.data().email.trim()) throw new Error('The selected account has no email. Check it and try again.');
    const climbId = registration.data().climbId;
    if (typeof climbId !== 'string' || !climbId || climbId.includes('/')) throw new Error('This registration has no valid climb.');
    const claim = doc(db, 'registrationClaims', uid, 'climbs', climbId);
    if ((await tx.get(claim)).exists()) throw new Error('This account already has a registration for this climb.');
    tx.update(ref, { userId: uid, email: account.data().email.trim().toLowerCase(), updatedAt: serverTimestamp() });
    tx.set(claim, { registrationId });
  });
  await logAudit({ action: 'walk-in linked', targetType: 'registration', targetId: registrationId });
}

// updateUserProfile callable: corrects the sign-in account and the profile together.
export async function updateProfile(uid: string, change: { name: string; email: string }): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await callable<{ uid: string; email: string; displayName: string }, { success: boolean }>('updateUserProfile')({ uid, email: change.email, displayName: change.name });
}

// Everything one account registered for (admins read all registrations).
export async function userClimbs(uid: string): Promise<MyClimb[]> {
  const snap = await getDocs(query(collection(firebase().db, 'registrations'), where('userId', '==', uid), limit(100)));
  return newestFirst(snap.docs.map((d) => toMyClimb(d.id, d.data())));
}

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const asDate = (v: unknown) => (v && typeof v === 'object' && 'toDate' in v ? (v as { toDate: () => Date }).toDate() : undefined);
const entry = (o: unknown): Record<string, unknown> => (o && typeof o === 'object' ? (o as Record<string, unknown>) : {});

// The members directory's inputs: every registration with an account, each climb's dates and linked officers.
// One read per doc, paged (Members #7); `capped` says the 20,000-doc stop was hit, so counts may be short.
export async function memberActivity(): Promise<{ regs: { userId: string; climb: MyClimb }[]; climbs: DirectoryClimb[]; capped: boolean }> {
  const db = firebase().db;
  const [regSnap, climbSnap] = await Promise.all([
    readAll(collection(db, 'registrations')),
    readAll(collection(db, 'climbs')),
  ]);
  // Staff the site registered get credit from their Attended tick instead.
  const regs = regSnap.docs.filter((d) => d.data().autoRegistered !== true).flatMap((d) => (text(d.data().userId) ? [{ userId: text(d.data().userId), climb: toMyClimb(d.id, d.data()) }] : []));
  const climbs = climbSnap.docs.map((d) => {
    const v = d.data();
    const officers = (Array.isArray(v.officers) ? v.officers : []).map((raw: unknown) => {
      const o = entry(raw);
      return { uid: text(o.uid) || text(o.userId), role: text(o.role) || 'Officer' };
    });
    return { id: d.id, title: text(v.title) || 'Untitled climb', dateLabel: text(v.dateLabel), start: asDate(v.startDate), end: asDate(v.endDate), officers, cancelled: v.status === 'cancelled', kind: text(v.type) };
  });
  return { regs, climbs, capped: regSnap.capped || climbSnap.capped };
}
