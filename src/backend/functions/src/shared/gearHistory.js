// Who took and returned MMS gear: the difference between two versions of a gear record, free of Firestore.
const text = (v) => typeof v === "string" ? v.trim() : "";
const day = (v) => /^\d{4}-\d{2}-\d{2}$/.test(text(v)) && !Number.isNaN(Date.parse(v)) ? text(v) : "";
export const DELETED_HOLDER = "Deleted account";

// Usable holder rows of a gear record: someone named, holding at least one; a due date that is no date is left out.
export const holdersOf = (gear) => (Array.isArray(gear?.holders) ? gear.holders : [])
  .map((h) => ({ uid: text(h?.uid), name: text(h?.name), qty: Number(h?.qty) || 0, due: day(h?.due) }))
  .filter((h) => h.name && h.qty > 0);

// Rows per person. A row saved before its account was linked counts as the account with the same name.
function byPerson(rows, uidOf) {
  const people = new Map();
  for (const row of rows) {
    const key = row.uid || uidOf.get(row.name.toLowerCase()) || row.name.toLowerCase();
    people.set(key, [...(people.get(key) ?? []), row]);
  }
  return people;
}

const count = (rows = []) => rows.reduce((total, r) => total + r.qty, 0);
const isDeleted = (r) => !r.uid && r.name === DELETED_HOLDER;
// What gearPrivacy does, and nothing else: the same rows, with a name blanked.
const onlyForgotten = (old, now) => old.length === now.length && now.some(isDeleted) &&
  now.every((r, i) => r.qty === old[i].qty && r.due === old[i].due && (isDeleted(r) || (r.uid === old[i].uid && r.name === old[i].name)));

// The earliest due date among the rows that are new or changed: what was just taken, not what they already had.
function dueOfNew(had = [], has = []) {
  const old = had.map((r) => `${r.qty} ${r.due}`);
  const isNew = (r) => {
    const at = old.indexOf(`${r.qty} ${r.due}`);
    if (at >= 0) old.splice(at, 1);
    return at < 0;
  };
  return has.filter(isNew).map((r) => r.due).filter(Boolean).sort()[0] ?? "";
}

// kind: took, returned, or removed (the whole item was deleted, which doesn't say the gear came back).
export function gearChanges(before, after) {
  const rows = [holdersOf(before), holdersOf(after)];
  if (onlyForgotten(...rows)) return []; // no gear moved
  const uidOf = new Map(rows.flat().filter((r) => r.uid).map((r) => [r.name.toLowerCase(), r.uid]));
  const [had, has] = rows.map((r) => byPerson(r, uidOf));
  const gear = text((after ?? before)?.name);
  const less = after ? "returned" : "removed";
  const change = (key) => {
    const [old, now] = [had.get(key), has.get(key)];
    const { uid, name } = (now ?? old)[0];
    const qty = count(now) - count(old);
    return qty > 0 ? { gear, uid, name, kind: "took", qty, due: dueOfNew(old, now) } : { gear, uid, name, kind: less, qty: -qty, due: "" };
  };
  return [...new Set([...had.keys(), ...has.keys()])].map(change).filter((c) => c.qty !== 0);
}
