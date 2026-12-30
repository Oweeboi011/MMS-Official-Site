import { isClimbCancelled } from "../shared/climbStatus.js";

const YEAR = 365 * 86400000;
// Membership number = full-fledged member (owner 2026-12-21).
const isMember = (u) => Boolean(u.memberNo) || u.membershipStage === "full";
const lastDay = (climb) => (climb.endDate ?? climb.startDate)?.toDate?.()?.getTime() ?? 0;
const eventDay = (eventId) => Date.parse(String(eventId).slice(0, 10)) || 0;

// Staff the site registered count by their Attended tick, not by the registration.
// Members page counts. Active = a climb or activity attended in the last 12 months (owner 2026-12-18).
export function memberStats({ users, regs, climbs, participants }, now = Date.now()) {
  const members = users.filter(isMember);
  const ids = new Set(members.map((u) => u.id));
  const recentClimbs = new Set(climbs.filter((c) => !isClimbCancelled(c) && lastDay(c) <= now && lastDay(c) > now - YEAR).map((c) => c.id));
  const active = new Set([
    ...regs.filter((r) => r.status === "confirmed" && !r.noShow && !r.autoRegistered && recentClimbs.has(r.climbId)).map((r) => r.userId),
    ...participants.filter((p) => p.attended !== false && eventDay(p.eventId) > now - YEAR && eventDay(p.eventId) <= now).map((p) => p.uid),
  ].filter((id) => ids.has(id)));
  const batches = new Set(members.map((u) => u.memberSince).filter((y) => Number.isInteger(y)));
  return { members: members.length, activeMembers: active.size, batches: batches.size };
}

export async function computeMemberStats(firestore, now = Date.now()) {
  const rows = async (name) => (await firestore.collection(name).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
  const [users, regs, climbs, roster, staff] = await Promise.all([rows("users"), rows("registrations"), rows("climbs"), rows("eventParticipants"), rows("eventStaffAttendance")]);
  const participants = [...roster, ...staff]; // a staff doc exists only when attended
  return memberStats({ users, regs, climbs, participants }, now);
}
