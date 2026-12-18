// Member side of `registrations` (rules: own docs only; create while the climb is open).
import { collection, doc, getDoc, getDocs, limit, query, runTransaction, serverTimestamp, updateDoc, where } from 'firebase/firestore/lite';
import type { Pledge } from '../data/donations';
import { newestFirst, toMyClimb, type Details, type MyClimb } from '../data/myClimbs';
import { buildRegistrationDoc, type ClimbRef, type FeeItem, type FeeLine, type RegistrationForm } from '../data/registration';
import { feeContext, feeContexts } from './feeContext';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

// The rules only allow reading your own registrations, so the query must filter by userId.
export async function hasRegistered(climbId: string, uid: string): Promise<boolean> {
  const { db } = firebase();
  const snap = await getDocs(query(collection(db, 'registrations'), where('userId', '==', uid), where('climbId', '==', climbId), limit(1)));
  return !snap.empty;
}

export async function register(climb: ClimbRef, user: { uid: string; email: string }, form: RegistrationForm, fees: FeeItem[]): Promise<string> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const db = firebase().db;
  const ref = doc(collection(db, 'registrations'));
  const claim = doc(db, 'registrationClaims', user.uid, 'climbs', climb.id);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(claim)).exists()) throw new Error('You already have a registration for this climb.');
    tx.set(ref, buildRegistrationDoc(climb, user, form, fees, serverTimestamp()));
    tx.set(claim, { registrationId: ref.id });
  });
  return ref.id;
}

// One of your own registrations (rules: owner or admin reads); null when missing.
export async function myRegistration(id: string): Promise<MyClimb | null> {
  const snap = await getDoc(doc(firebase().db, 'registrations', id));
  if (!snap.exists()) return null;
  const ctx = await feeContext(String(snap.data().climbId ?? '')).catch(() => undefined);
  return toMyClimb(snap.id, snap.data(), ctx);
}

export async function myRegistrations(uid: string): Promise<MyClimb[]> {
  const snap = await getDocs(query(collection(firebase().db, 'registrations'), where('userId', '==', uid), limit(100)));
  const ctx = await feeContexts(snap.docs.map((d) => String(d.data().climbId ?? '')));
  return newestFirst(snap.docs.map((d) => toMyClimb(d.id, d.data(), ctx.get(String(d.data().climbId ?? '')))));
}

// Exactly the fields the rules allow a member to change when withdrawing.
export async function cancelRegistration(id: string, reason: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await updateDoc(doc(firebase().db, 'registrations', id), {
    status: 'cancelled', cancelledByMember: true, cancellationReason: reason.trim().slice(0, 500) || 'Cancelled by the member',
    cancelledAt: serverTimestamp(), updatedAt: serverTimestamp(),
  });
}

// Exactly the fields the rules let a member change after registering.
export async function updateMyDetails(id: string, x: Details): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await updateDoc(doc(firebase().db, 'registrations', id), {
    mobile: x.mobile.trim(), medicalConditions: x.medicalConditions.trim().slice(0, 1000),
    emergencyContact: { name: x.ecName.trim(), mobile: x.ecMobile.trim(), relationship: x.ecRelationship.trim() },
    updatedAt: serverTimestamp(),
  });
}

// What a member is paying for, saved without a receipt (old app Save draft); officers see the balance. Rules: owner payment list.
export async function setMyChoices(id: string, feeBreakdown: FeeLine[]): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await updateDoc(doc(firebase().db, 'registrations', id), { feeBreakdown, updatedAt: serverTimestamp() });
}

// Rules: memberIsUpdatingOwnPledge (donation + updatedAt only; null clears it).
export async function setMyPledge(id: string, pledge: Pledge | null): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await updateDoc(doc(firebase().db, 'registrations', id), { donation: pledge, updatedAt: serverTimestamp() });
}
