// The Firestore side of the admin Insights page: every registration and climb, recent notifications.
// Admins read all of these (rules); each read is independent so one denied collection doesn't blank the page.
import { collection, getDocs, limit, orderBy, query } from 'firebase/firestore/lite';
import { toAdminReg, type AdminReg } from '../data/adminRegistrations';
import { contextOf } from '../data/feeEngine';
import { toClimbFacts, type ClimbFacts } from '../data/insightStats';
import { allGroups } from './feeContext';
import { firebase } from './firebase';
import { listUsers } from './users';
import { withTrainingClimbFeesOrNone } from './trainingClimbFees';

const settled = <T>(p: Promise<T>, fallback: T) => p.catch(() => fallback);

export interface InsightData { regs: AdminReg[]; climbs: ClimbFacts[]; noticeTypes: string[] | null; users: number | null } // null: couldn't be read

export async function loadInsightData(): Promise<InsightData> {
  const { db } = firebase();
  const [regSnap, climbSnap, noticeSnap, users] = await Promise.all([
    getDocs(query(collection(db, 'registrations'), limit(1000))),
    getDocs(query(collection(db, 'climbs'), limit(500))),
    settled(getDocs(query(collection(db, 'notifications'), orderBy('createdAt', 'desc'), limit(500))), null),
    settled(listUsers(), null),
  ]);
  const priv = await allGroups();
  const ctxOf = new Map(await Promise.all(climbSnap.docs.map(async (c) => [
    c.id, contextOf(await withTrainingClimbFeesOrNone(c.id, c.data()), priv.get(c.id)),
  ] as const)));
  return {
    regs: regSnap.docs.map((d) => toAdminReg(d.id, d.data(), ctxOf.get(String(d.data().climbId ?? '')))),
    climbs: climbSnap.docs.map((d) => toClimbFacts(d.id, d.data())),
    noticeTypes: noticeSnap && noticeSnap.docs.map((d) => String(d.data().type ?? '')),
    users: users && users.length,
  };
}
