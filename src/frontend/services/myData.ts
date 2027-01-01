// Everything the rules let you read about yourself. Any failed read fails the whole download: never a partial file.
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore/lite';
import { firebase } from './firebase';
import { loadMyGear } from './myGear';

export async function loadMyData(uid: string): Promise<Record<string, unknown>> {
  const { db } = firebase();
  const one = async (name: string) => (await getDoc(doc(db, name, uid))).data() ?? null;
  const mine = async (name: string, field = 'userId') =>
    (await getDocs(query(collection(db, name), where(field, '==', uid)))).docs.map((d) => ({ id: d.id, ...d.data() }));
  const account = await one('users');
  const member = account?.accountType === 'member'; // the stored type, as the rules read it
  const roster = (name: string) => (member ? mine(name, 'uid') : 'Shown to member accounts only. Ask an MMS admin if you joined a training.');
  const [details, registrations, merchOrders, climbFeedback, notifyMe, notifications, training, trainingStaff, gearHeld, gearHistory] = await Promise.all([
    one('memberDetails'), mine('registrations'), mine('merchOrders'), mine('feedback'), mine('eventRsvps', 'uid'), mine('notifications'),
    roster('eventParticipants'), roster('eventStaffAttendance'), loadMyGear(), mine('gearHistory', 'uid'),
  ]);
  return { account, details, registrations, merchOrders, climbFeedback, notifyMe, notifications, training, trainingStaff, gearHeld, gearHistory };
}
