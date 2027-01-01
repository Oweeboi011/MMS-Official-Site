// Bell notices for gear out with people: the day before it is due, the day after, then weekly until it is returned.
import { holdersOf } from "../shared/gearHistory.js";

const DAY_MS = 86400000;
const WEEK = 7;
const dayLabel = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const line = (i) => `${i.gear} × ${i.qty} (${dayLabel.format(Date.parse(i.due))})`;

function noticeFor(uid, { late, soon }, today) {
  const parts = [];
  if (late.length) parts.push(`Past due: ${late.map(line).join(", ")}.`);
  if (soon.length) parts.push(`Due tomorrow: ${soon.map(line).join(", ")}.`);
  return {
    userId: uid, id: `gear-due-${uid}-${today}`, type: "gear_due", title: late.length ? "MMS gear to return" : "MMS gear due tomorrow",
    message: `${parts.join(" ")} Return it or tell an MMS officer if you need more time.`, link: "/account/details",
  };
}

// "late", "soon" or null: whether this due date gets a nudge today.
function nudge(due, today) {
  const daysLate = Math.round((Date.parse(today) - Date.parse(due)) / DAY_MS);
  if (daysLate === -1) return "soon";
  return daysLate > 0 && (daysLate - 1) % WEEK === 0 ? "late" : null;
}

// One notice per person per day, covering everything of theirs that is due for a nudge today.
export function gearNotices(items, today) {
  const people = new Map();
  const loans = items.flatMap((item) => holdersOf(item).map((h) => ({ ...h, gear: item.name })));
  for (const loan of loans.filter((l) => l.uid && l.due)) {
    const when = nudge(loan.due, today);
    if (!when) continue;
    const mine = people.get(loan.uid) ?? { late: [], soon: [] };
    mine[when].push(loan);
    people.set(loan.uid, mine);
  }
  return [...people].map(([uid, mine]) => noticeFor(uid, mine, today));
}
