// Officer side of `registrations`; refunds are written by a server callable. Lazy: /admin/climbs/:id only.
import { getFunctions, httpsCallable } from 'firebase/functions';
import { Timestamp, addDoc, collection, doc, getDocs, limit, orderBy, query, runTransaction, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore/lite';
import { manualPaymentPatch, noShowPatch, reviewPayment, splitPatches, toAdminReg, walkInDoc, type AdminReg, type WalkIn } from '../data/adminRegistrations';
import type { BulkAction, BulkStep } from '../data/bulkRegs';
import { logAudit } from './auditLog';
import { groupsToDoc } from '../data/feeEngine';
import { RIDE_LABEL, travelPatch, type Travel } from '../data/travel';
import { feeContext, feeContexts } from './feeContext';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';

export async function climbRegistrations(climbId: string): Promise<AdminReg[]> {
  const [snap, ctx] = await Promise.all([getDocs(query(collection(firebase().db, 'registrations'), where('climbId', '==', climbId))), feeContext(climbId)]);
  return snap.docs.map((d) => toAdminReg(d.id, d.data(), ctx)).sort((a, b) => a.createdAt - b.createdAt);
}

async function patch(id: string, data: Record<string, unknown>) {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await updateDoc(doc(firebase().db, 'registrations', id), data);
}

export async function setRegistrationStatus(id: string, status: string, label = '') {
  await patch(id, { status, updatedAt: serverTimestamp() });
  await logAudit({ action: 'registration status', targetType: 'registration', targetId: id, targetLabel: label, details: status });
}

export async function reviewRegistrationPayment(reg: AdminReg, index: number | number[], status: 'verified' | 'rejected', reviewer: { name: string; uid: string }) {
  await patch(reg.id, reviewPayment(reg, index, status, reviewer, serverTimestamp()));
  const amount = [index].flat().reduce((sum, i) => sum + (reg.payments[i]?.amount ?? 0), 0);
  await logAudit({ action: `payment ${status}`, targetType: 'registration', targetId: reg.id, targetLabel: `${reg.name} · ${reg.title}`, details: `₱${amount}` });
}

export async function recordManualPayment(reg: AdminReg, amount: number, note: string, verified: boolean, reviewer: { name: string; uid: string }) {
  await patch(reg.id, manualPaymentPatch(reg, amount, note, verified, reviewer, Timestamp.now(), serverTimestamp()));
  await logAudit({ action: 'payment recorded', targetType: 'registration', targetId: reg.id, targetLabel: `${reg.name} · ${reg.title}`, details: [`₱${amount}`, verified ? 'verified' : 'awaiting review', note.trim()].filter(Boolean).join(' · ') });
}

// One write and one audit entry per registration, in order; stops at the first failure (the reload shows what saved).
export async function applyBulk(steps: BulkStep[], action: BulkAction, reviewer: { name: string; uid: string }) {
  for (const { reg, payments } of steps) {
    if (action === 'paid') await reviewRegistrationPayment(reg, payments, 'verified', reviewer);
    else await setRegistrationStatus(reg.id, action, `${reg.name} · ${reg.title}`);
  }
}

// Officer edit of details, member type, services, guests and fees paid directly (old EditRegistrationModal).
export async function editRegistration(reg: AdminReg, data: Record<string, unknown>, change: string) {
  await patch(reg.id, { ...data, updatedAt: serverTimestamp() });
  await logAudit({ action: 'registration edited', targetType: 'registration', targetId: reg.id, targetLabel: `${reg.name} · ${reg.title}`, details: change });
}

// Who shares one unit of a service (porter): climbPrivate.serviceGroups[label], stored as [{ ids }] (no nested arrays).
export async function saveServiceGroups(climbId: string, label: string, groups: string[][]) {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await setDoc(doc(firebase().db, 'climbPrivate', climbId), { serviceGroups: { [label]: groupsToDoc(groups) }, updatedAt: serverTimestamp() }, { merge: true });
  await logAudit({ action: 'service groups', targetType: 'climb', targetId: climbId, targetLabel: label, details: `${groups.length} group(s)` });
}

export async function setAdminNotes(id: string, notes: string, label = '') {
  await patch(id, { adminNotes: notes.trim().slice(0, 2000), updatedAt: serverTimestamp() });
  await logAudit({ action: 'notes edited', targetType: 'registration', targetId: id, targetLabel: label });
}

// A picked account is registered with its registrationClaims doc in the same transaction (rules check both).
async function registerAccount(data: Record<string, unknown>, uid: string, climbId: string): Promise<string> {
  const db = firebase().db;
  const ref = doc(collection(db, 'registrations'));
  const claim = doc(db, 'registrationClaims', uid, 'climbs', climbId);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(claim)).exists()) throw new Error('This account already has a registration for this climb.');
    tx.set(ref, data);
    tx.set(claim, { registrationId: ref.id });
  });
  return ref.id;
}

export async function addWalkIn(climb: { id: string; title: string; dateLabel: string; location: string }, w: WalkIn, recorder: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const data = walkInDoc(climb, w, recorder, serverTimestamp(), Timestamp.now());
  const id = w.uid ? await registerAccount(data, w.uid, climb.id) : (await addDoc(collection(firebase().db, 'registrations'), data)).id;
  await logAudit({ action: w.uid ? 'registered by officer' : 'walk-in added', targetType: 'registration', targetId: id, targetLabel: `${w.name} · ${climb.title}`, details: w.cash ? `cash ₱${w.cash}` : '' });
}

// Newest 1,000 across all climbs, for search (old app AllRegistrations).
export async function recentRegistrations(): Promise<AdminReg[]> {
  const snap = await getDocs(query(collection(firebase().db, 'registrations'), orderBy('createdAt', 'desc'), limit(1000)));
  const ctx = await feeContexts(snap.docs.map((d) => String(d.data().climbId ?? '')));
  return snap.docs.map((d) => toAdminReg(d.id, d.data(), ctx.get(String(d.data().climbId ?? ''))));
}

export async function recordRefund(reg: AdminReg, amount: number, note: string, requestId: string) {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const { app } = firebase();
  await httpsCallable<{ registrationId: string; amount: number; note: string; requestId: string }, { success: boolean }>(
    getFunctions(app, 'asia-southeast1'),
    'recordRegistrationRefund',
  )({ registrationId: reg.id, amount, note, requestId });
}

export async function setNoShow(reg: AdminReg, noShow: boolean, by: string) {
  await patch(reg.id, noShowPatch(noShow, by, serverTimestamp()));
  await logAudit({ action: noShow ? 'marked no-show' : 'no-show cleared', targetType: 'registration', targetId: reg.id, targetLabel: `${reg.name} · ${reg.title}` });
}

export async function setPickupPoint(reg: AdminReg, pickupPoint: string) {
  await patch(reg.id, { pickupPoint, updatedAt: serverTimestamp() });
  await logAudit({ action: 'pickup point set', targetType: 'registration', targetId: reg.id, targetLabel: `${reg.name} · ${reg.title}`, details: pickupPoint || 'not set' });
}

export async function setTravel(reg: AdminReg, travel: Travel) {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const fees = reg.ctx?.fees;
  if (!fees) throw new Error('This climb’s fees did not load. Reload the page and try again.');
  const { db } = firebase();
  const ref = doc(db, 'registrations', reg.id);
  await runTransaction(db, async (tx) => { // the latest ticks: the member may have changed theirs since this list loaded
    const now = (await tx.get(ref)).data();
    if (!now) throw new Error('This registration no longer exists.');
    tx.update(ref, { ...travelPatch(now, fees, travel), updatedAt: serverTimestamp() });
  });
  await logAudit({ action: 'transport set', targetType: 'registration', targetId: reg.id, targetLabel: `${reg.name} · ${reg.title}`, details: RIDE_LABEL[travel.ride] });
}

export async function setVan(reg: AdminReg, vanId: string) {
  await patch(reg.id, { vanId, updatedAt: serverTimestamp() });
  await logAudit({ action: 'van set', targetType: 'registration', targetId: reg.id, targetLabel: `${reg.name} · ${reg.title}`, details: vanId ? 'assigned' : 'not set' });
}

// climbExpenses/{climbId}: admin-only cost lines (old app ExpensesCard: items [{ label, amount }]; session on trainings).
// All registrations change together or not at all.
export async function splitPayment(payer: AdminReg, index: number, shares: { reg: AdminReg; amount: number }[], actor: string) {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const ids = shares.map(() => crypto.randomUUID());
  const { db } = firebase();
  const ref = (id: string) => doc(db, 'registrations', id);
  const moved = await runTransaction(db, async (tx) => {
    const [current, ...targets] = await Promise.all([payer, ...shares.map((s) => s.reg)].map(async ({ id }) => {
      const snap = await tx.get(ref(id));
      if (!snap.exists()) throw new Error('A registration no longer exists.');
      return toAdminReg(id, snap.data());
    }));
    if (current.climbId !== payer.climbId || targets.some((r) => r.climbId !== current.climbId || r.status === 'cancelled')) {
      throw new Error('Choose a current registration on the same climb.');
    }
    const fresh = shares.map(({ amount }, i) => ({ reg: targets[i], amount }));
    const result = splitPatches(current, index, fresh, actor, (i) => ids[i]);
    tx.update(ref(payer.id), { ...result.payer, updatedAt: serverTimestamp() });
    for (const r of result.recipients) tx.update(ref(r.id), { ...r.patch, updatedAt: serverTimestamp() });
    return result.moved;
  });
  await logAudit({ action: 'payment split', targetType: 'registration', targetId: payer.id, targetLabel: `${payer.name} · ${payer.title}`, details: `₱${moved} to ${shares.map((s) => s.reg.name).join(', ')}` });
}
