import { DELETED_HOLDER } from "./gearHistory.js";

// A deleted account's gear is still out, so its rows stay, without the name or account. Holders first: the history
// trigger ignores that change, and a later return is then recorded without the name too.
export async function forgetGearHolder(db, uid) {
  const rowsOf = (snap) => Array.isArray(snap.data()?.holders) ? snap.data().holders : [];
  const holds = (snap) => rowsOf(snap).some((h) => h?.uid === uid);
  const gear = (await db.collection("gear").get()).docs.filter(holds);
  await Promise.all(gear.map(({ ref }) => db.runTransaction(async (tx) => {
    const now = await tx.get(ref);
    if (!holds(now)) return;
    tx.update(ref, { holders: rowsOf(now).map((h) => h?.uid === uid ? { ...h, uid: "", name: DELETED_HOLDER } : h) });
  })));
  const loans = await db.collection("gearHistory").where("uid", "==", uid).get();
  await Promise.all(loans.docs.map((d) => d.ref.update({ uid: "", name: DELETED_HOLDER })));
}
