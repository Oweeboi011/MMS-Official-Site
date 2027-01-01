// #157 / #156 admin insights: the ported insight callables + recent errors and page views (admin reads).
import { getFunctions, httpsCallable } from 'firebase/functions';
import { collection, getDocs, limit, orderBy, query, where, type QueryDocumentSnapshot } from 'firebase/firestore/lite';
import type { PageView } from '../data/insightStats';
import { VITALS_MAX, type Vital } from '../data/webVitals';
import { firebase } from './firebase';

export const INSIGHTS = [
  ['getFunctionHealth', 'Functions (24 h)'],
  ['getStorageUsage', 'Storage'],
  ['getBillingCost', 'Billing this month'],
  ['getEmailStats', 'Email (Brevo)'],
] as const;

export async function callInsight(name: string): Promise<Record<string, unknown>> {
  const fn = httpsCallable(getFunctions(firebase().app, 'asia-southeast1'), name);
  return (await fn({})).data as Record<string, unknown>;
}

const millis = (v: unknown) => (v && typeof v === 'object' && 'toMillis' in v ? (v as { toMillis: () => number }).toMillis() : 0);

const toError = (d: QueryDocumentSnapshot) => ({ id: d.id, type: String(d.data().type ?? ''), source: String(d.data().source ?? ''), message: String(d.data().message ?? ''), path: String(d.data().path ?? ''), at: millis(d.data().createdAt) });

export async function recentErrors(max = 50) {
  const snap = await getDocs(query(collection(firebase().db, 'failedRequests'), orderBy('createdAt', 'desc'), limit(max)));
  return snap.docs.map(toError);
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86400_000);

// Errors visitors hit on pages in the last 7 days (max 500 reads); server errors stay in Recent errors.
export async function weekPageErrors() {
  const snap = await getDocs(query(collection(firebase().db, 'failedRequests'), where('type', '==', 'client'), where('createdAt', '>=', daysAgo(7)), orderBy('createdAt', 'desc'), limit(500)));
  return snap.docs.map(toError);
}

const figure = (v: unknown) => (typeof v === 'number' ? v : null);
export async function recentVitals(): Promise<Vital[]> {
  const snap = await getDocs(query(collection(firebase().db, 'webVitals'), where('timestamp', '>=', daysAgo(28)), orderBy('timestamp', 'desc'), limit(VITALS_MAX)));
  return snap.docs.map((d) => ({ at: millis(d.data().timestamp), path: String(d.data().path ?? ''), lcp: Number(d.data().lcp) || 0, inp: figure(d.data().inp), cls: figure(d.data().cls) }));
}

// Page views in the window (max 2,000 reads), newest first.
export async function recentViews(days = 30): Promise<PageView[]> {
  const snap = await getDocs(query(collection(firebase().db, 'pageViews'), where('timestamp', '>=', daysAgo(days)), orderBy('timestamp', 'desc'), limit(2000)));
  return snap.docs.map((d) => ({ at: millis(d.data().timestamp), path: String(d.data().path ?? ''), session: String(d.data().sessionId ?? '') }));
}
