// Merch (climb shirts, MMS items): officers post an item, signed-in people pre-order sizes, pay by GCash with a
// receipt, officers verify (ADR 0017). Pure: shapes, checks and the supplier's size totals. No React, no Firebase.
import type { Doc } from '../lib/firestoreRest';
import { manilaDay } from '../lib/manila';
import { csvRows } from '../lib/csv';
import { payToCopy, payToOf, payToOr, type PayTo } from './payTo';

export interface MerchItem {
  id: string; title: string; description: string; photos: string[]; price: number; sizes: string[];
  deadline: string; // YYYY-MM-DD (Manila), '' = no deadline
  climbId: string; ordersOpen: boolean;
  payTo: PayTo | null; // the item's own GCash; blank → the MMS QR (ADR 0019)
}
export interface OrderLine { size: string; qty: number }
export type MerchPayment = 'unpaid' | 'submitted' | 'verified' | 'rejected';
export interface MerchOrder {
  id: string; merchId: string; merchTitle: string; userId: string; name: string; email: string; mobile: string;
  items: OrderLine[]; total: number; status: 'pending' | 'cancelled'; paymentStatus: MerchPayment;
  receipt: { url: string; fileName: string } | null; adminNotes: string; createdAt: number;
  claimedAt: number; // handed to the buyer (0 = not yet)
  payTo: MerchItem['payTo']; // copied at order time, so the buyer can still pay if the item is later hidden
}

const MAX_LINES = 10;
export const MAX_QTY = 20;
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const https = (v: unknown) => (typeof v === 'string' && v.startsWith('https://') ? v : '');
function list(v: unknown): string[] {
  const raw = Array.isArray(v) ? v : String(v ?? '').split('\n');
  return raw.map((x) => String(x).trim()).filter(Boolean);
}
const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);
const day = (v: unknown) => {
  if (typeof v === 'string') return v.slice(0, 10);
  if (v instanceof Date) return manilaDay(v); // REST reads decode timestamps to Date
  return v && typeof v === 'object' && 'toDate' in v ? manilaDay((v as { toDate: () => Date }).toDate()) : '';
};

export function toMerch(id: string, d: Doc): MerchItem {
  return {
    id, title: str(d.title) || 'Merch', description: str(d.description), photos: list(d.photos).filter((p) => p.startsWith('https://')),
    price: typeof d.price === 'number' ? d.price : Number(d.price) || 0, sizes: list(d.sizes), deadline: day(d.orderDeadline),
    climbId: str(d.climbId), ordersOpen: d.ordersOpen === true,
    payTo: payToOf(d),
  };
}

// Orders close when officers untick "Orders open" or the deadline day has passed (Manila).
export const canOrder = (m: MerchItem, now = new Date()) => m.ordersOpen && (!m.deadline || manilaDay(now) <= m.deadline);

const shortDay = new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric' });

export function orderWindow(m: MerchItem, now = new Date()): string {
  if (!canOrder(m, now)) return 'Orders closed';
  if (!m.deadline) return 'Pre-order';
  return `Order by ${shortDay.format(new Date(m.deadline + 'T12:00:00+08:00'))}`;
}

export const orderTotal = (price: number, items: OrderLine[]) => items.reduce((n, l) => n + price * l.qty, 0);

export function orderProblem(m: MerchItem, items: OrderLine[]): string {
  const picked = items.filter((l) => l.qty > 0);
  if (!picked.length) return 'Choose at least one size and quantity.';
  if (picked.length > MAX_LINES) return `At most ${MAX_LINES} sizes per order.`;
  if (picked.some((l) => !Number.isInteger(l.qty) || l.qty > MAX_QTY)) return `Quantity is a whole number up to ${MAX_QTY}.`;
  if (m.sizes.length && picked.some((l) => !m.sizes.includes(l.size))) return 'Pick a size from the list.';
  return '';
}

// The Firestore doc for a new order (rules: merchOrders create). `now` = serverTimestamp().
export function orderDoc(m: MerchItem, user: { uid: string; email: string; name: string; mobile: string }, items: OrderLine[], now: unknown, mms: PayTo | null = null) {
  const payTo = payToOr(m.payTo, mms);
  const picked = items.filter((l) => l.qty > 0).map((l) => ({ size: l.size || 'One size', qty: l.qty }));
  return {
    merchId: m.id, merchTitle: m.title, userId: user.uid, email: user.email, name: user.name.trim().slice(0, 120), mobile: user.mobile.trim().slice(0, 30),
    items: picked, total: orderTotal(m.price, picked), status: 'pending', paymentStatus: 'unpaid', createdAt: now, updatedAt: now,
    ...(payTo ? { payTo } : {}),
  };
}

const PAYMENTS: MerchPayment[] = ['unpaid', 'submitted', 'verified', 'rejected'];
export function toOrder(id: string, d: Doc): MerchOrder {
  const r = (d.receipt ?? null) as Doc | null;
  return {
    id, merchId: str(d.merchId), merchTitle: str(d.merchTitle), userId: str(d.userId), name: str(d.name), email: str(d.email), mobile: str(d.mobile),
    items: (Array.isArray(d.items) ? d.items : []).map((l) => (l ?? {}) as Doc).map((l) => ({ size: str(l.size), qty: Number(l.qty) || 0 })),
    total: typeof d.total === 'number' ? d.total : 0, status: d.status === 'cancelled' ? 'cancelled' : 'pending',
    paymentStatus: PAYMENTS.includes(d.paymentStatus as MerchPayment) ? (d.paymentStatus as MerchPayment) : 'unpaid',
    receipt: r && https(r.url) ? { url: https(r.url), fileName: str(r.fileName) } : null, adminNotes: str(d.adminNotes), createdAt: millis(d.createdAt),
    claimedAt: millis(d.claimedAt), payTo: payToCopy(d.payTo),
  };
}

export const PAYMENT_LABEL: Record<MerchPayment, string> = { unpaid: 'Not paid yet', submitted: 'Receipt sent, checking', verified: 'Paid', rejected: 'Receipt not accepted' };
export const canPay = (o: MerchOrder) => o.status === 'pending' && (o.paymentStatus === 'unpaid' || o.paymentStatus === 'rejected');
// Not once a receipt is in: officers must check that money first (then reject it, or refund outside the site).
export const canCancel = (o: MerchOrder) => o.status === 'pending' && (o.paymentStatus === 'unpaid' || o.paymentStatus === 'rejected');

// For the supplier: pieces per size across live orders, paid and all.
export function sizeTotals(orders: MerchOrder[]): { size: string; all: number; paid: number }[] {
  const rows = new Map<string, { size: string; all: number; paid: number }>();
  for (const o of orders.filter((x) => x.status === 'pending')) {
    for (const l of o.items) {
      const row = rows.get(l.size) ?? { size: l.size, all: 0, paid: 0 };
      row.all += l.qty;
      if (o.paymentStatus === 'verified') row.paid += l.qty;
      rows.set(l.size, row);
    }
  }
  return [...rows.values()];
}

export function ordersCsv(orders: MerchOrder[]): string {
  const head = ['Name', 'Email', 'Mobile', 'Items', 'Total', 'Payment', 'Status', 'Claimed'];
  const rows = orders.map((o) => [o.name, o.email, o.mobile, o.items.map((l) => `${l.size} × ${l.qty}`).join('; '), String(o.total), PAYMENT_LABEL[o.paymentStatus], o.status, o.claimedAt ? 'Yes' : '']);
  return csvRows([head, ...rows]);
}

// Admin order list filter: what to act on (receipt to check, still unpaid) and a buyer search.
export const ORDER_VIEWS = [['', 'All orders'], ['check', 'Receipt to check'], ['unpaid', 'Not paid yet'], ['paid', 'Paid'], ['unclaimed', 'Paid, not claimed'], ['cancelled', 'Cancelled']] as const;
const VIEW_TEST: Record<string, (o: MerchOrder) => boolean> = {
  check: (o) => o.status === 'pending' && o.paymentStatus === 'submitted',
  unpaid: (o) => canPay(o),
  paid: (o) => o.status === 'pending' && o.paymentStatus === 'verified',
  unclaimed: (o) => o.status === 'pending' && o.paymentStatus === 'verified' && !o.claimedAt,
  cancelled: (o) => o.status === 'cancelled',
};
export function filterOrders(orders: MerchOrder[], view: string, text: string): MerchOrder[] {
  const q = text.trim().toLowerCase();
  const test = VIEW_TEST[view];
  return orders.filter((o) => (!test || test(o)) && (!q || [o.name, o.email, o.mobile].some((v) => v.toLowerCase().includes(q))));
}

// Top of My orders: live orders, what is still to pay, and what is paid.
export function myOrdersSummary(orders: MerchOrder[]) {
  const live = orders.filter((o) => o.status === 'pending');
  const sum = (list: MerchOrder[]) => list.reduce((t, o) => t + Math.round(o.total * 100), 0) / 100;
  return { orders: live.length, toPay: sum(live.filter(canPay)), paid: sum(live.filter((o) => o.paymentStatus === 'verified')), cancelled: orders.length - live.length };
}

// Days left to order, counting the deadline day (Manila); null when there is no deadline or orders are closed.
export function daysToOrder(m: MerchItem, now = new Date()): number | null {
  if (!m.deadline || !canOrder(m, now)) return null;
  const today = Date.parse(`${manilaDay(now)}T00:00:00Z`);
  return Math.round((Date.parse(`${m.deadline}T00:00:00Z`) - today) / 86_400_000) + 1;
}

export const pieces = (items: OrderLine[]) => items.reduce((n, l) => n + l.qty, 0);

// This buyer's live orders for one item, to avoid ordering twice by mistake.
export const ordersForItem = (orders: MerchOrder[], merchId: string) => orders.filter((o) => o.merchId === merchId && o.status === 'pending');

// Paid orders still waiting to be handed over (the claim list at the climb or meet-up).
export const toClaim = (orders: MerchOrder[]) => orders.filter((o) => o.status === 'pending' && o.paymentStatus === 'verified' && !o.claimedAt);
