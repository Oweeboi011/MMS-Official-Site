// Merch orders (ADR 0017): the buyer's own orders and an admin's view of one item's orders.
import { addDoc, collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore/lite';
import { orderDoc, toMerch, toOrder, type MerchItem, type MerchOrder, type MerchPayment, type OrderLine } from '../data/merch';
import type { PayTo } from '../data/payTo';
import { logAudit } from './auditLog';
import type { Expense } from '../data/adminRegistrations';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';
import { uploadMerchReceipt, type OnProgress } from './uploads';

const orders = () => collection(firebase().db, 'merchOrders');
const guard = () => { if (!writesEnabled) throw new Error(readOnlyMessage); };
const newest = (list: MerchOrder[]) => list.sort((a, b) => b.createdAt - a.createdAt);

export async function placeOrder(m: MerchItem, buyer: { uid: string; email: string; name: string; mobile: string }, items: OrderLine[], mms: PayTo | null): Promise<string> {
  guard();
  return (await addDoc(orders(), orderDoc(m, buyer, items, serverTimestamp(), mms))).id;
}

export async function myOrders(uid: string): Promise<MerchOrder[]> {
  const snap = await getDocs(query(orders(), where('userId', '==', uid)));
  return newest(snap.docs.map((d) => toOrder(d.id, d.data())));
}

// One receipt per order (rules: buyerPays); a rejected one can be replaced.
export async function payOrder(o: MerchOrder, uid: string, file: File, onProgress?: OnProgress): Promise<void> {
  guard();
  const receipt = await uploadMerchReceipt(o.merchId, uid, file, onProgress);
  await updateDoc(doc(orders(), o.id), { receipt, paymentStatus: 'submitted', paymentSubmittedAt: serverTimestamp(), updatedAt: serverTimestamp() });
}

export async function cancelOrder(o: MerchOrder): Promise<void> {
  guard();
  await updateDoc(doc(orders(), o.id), { status: 'cancelled', updatedAt: serverTimestamp() });
}

// Signed-in read, so admins see drafts too.
export async function merchItem(id: string): Promise<MerchItem | null> {
  const snap = await getDoc(doc(firebase().db, 'merch', id));
  return snap.exists() ? toMerch(id, snap.data()) : null;
}

export async function itemOrders(merchId: string): Promise<MerchOrder[]> {
  const snap = await getDocs(query(orders(), where('merchId', '==', merchId)));
  return newest(snap.docs.map((d) => toOrder(d.id, d.data())));
}

export async function reviewOrder(o: MerchOrder, status: Extract<MerchPayment, 'verified' | 'rejected'>, adminEmail: string): Promise<void> {
  guard();
  await updateDoc(doc(orders(), o.id), { paymentStatus: status, verifiedAt: status === 'verified' ? serverTimestamp() : null, verifiedBy: adminEmail, updatedAt: serverTimestamp() });
  await logAudit({ action: `merch payment ${status}`, targetType: 'merchOrder', targetId: o.id, targetLabel: `${o.name} · ${o.merchTitle}`, details: `₱${o.total}` });
}

export async function setClaimed(o: MerchOrder, claimed: boolean): Promise<void> {
  guard();
  await updateDoc(doc(orders(), o.id), { claimedAt: claimed ? serverTimestamp() : null, updatedAt: serverTimestamp() });
  await logAudit({ action: claimed ? 'merch claimed' : 'merch claim undone', targetType: 'merchOrder', targetId: o.id, targetLabel: `${o.name} · ${o.merchTitle}`, details: o.items.map((l) => `${l.size} × ${l.qty}`).join(', ') });
}

export async function setOrderNotes(o: MerchOrder, adminNotes: string): Promise<void> {
  guard();
  await updateDoc(doc(orders(), o.id), { adminNotes: adminNotes.slice(0, 1000), updatedAt: serverTimestamp() });
}

// merchCosts/{merchId} (Finance #13): supplier and other costs, admins only; the nightly finance summary subtracts them.
export async function loadMerchCosts(id: string): Promise<Expense[]> {
  const snap = await getDoc(doc(firebase().db, 'merchCosts', id));
  const items = snap.exists() && Array.isArray(snap.data().items) ? (snap.data().items as Record<string, unknown>[]) : [];
  return items.map((i) => ({ label: String(i.label ?? ''), amount: Number(i.amount) || 0 })).filter((i) => i.label);
}

export async function saveMerchCosts(id: string, items: Expense[]): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await setDoc(doc(firebase().db, 'merchCosts', id), { items: items.map((i) => ({ label: i.label, amount: i.amount })), updatedAt: serverTimestamp() });
  await logAudit({ action: 'merch costs saved', targetType: 'content', targetId: id, details: `${items.length} line(s)` });
}
