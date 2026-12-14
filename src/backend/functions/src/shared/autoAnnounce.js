// ADR 0018: a climb or merch item posts one announcement the first time it goes public.
// Pure: returns the announcement fields (no publishedAt) or null; the trigger stamps and writes it.
const LISTED = ["open", "closed"];
const day = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", weekday: "short", month: "short", day: "numeric" });
function asDate(v) {
  if (v instanceof Date) return v;
  return v && typeof v.toDate === "function" ? v.toDate() : null;
}
const lead = (s) => (s ? `**${s}.** ` : "");
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

export const climbWentPublic = (before, after) => LISTED.includes(after?.status) && !LISTED.includes(before?.status);
export const merchWentPublic = (before, after) => after?.published === true && before?.published !== true;

export function climbAnnouncement(id, c) {
  const start = asDate(c.startDate);
  const when = [start && day.format(start), c.location].filter(Boolean).join(" · ");
  return {
    title: clip(`New climb: ${c.title || "Open climb"}`, 200),
    summary: clip(`${lead(when)}Open for sign-ups on the climb page.`, 2000),
    category: "Climbs",
    link: `/climbs/${id}`,
    published: true,
  };
}

export function merchAnnouncement(id, m) {
  const deadline = asDate(m.orderDeadline);
  const price = Number.isInteger(m.price) ? `₱${m.price.toLocaleString("en-PH")}` : "";
  const order = deadline ? `Order by ${day.format(deadline)}` : "Pre-order now";
  return {
    title: clip(`New merch: ${m.title || "MMS merch"}`, 200),
    summary: clip(`${lead(price)}${order}; pay by GCash on the site.`, 2000),
    category: "Organization",
    link: `/merch/${id}`,
    published: true,
  };
}
