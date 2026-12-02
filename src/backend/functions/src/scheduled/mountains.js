import * as logger from "firebase-functions/logger";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../shared/admin.js";
import { parsePeaks, rankedPeaks } from "../shared/wikiPeaks.js";

const SOURCE = "https://en.wikipedia.org/w/api.php?action=parse&page=List_of_mountains_in_the_Philippines&prop=wikitext&format=json&formatversion=2";
const TOP = 200;
const MIN_PARSED = 150; // fewer means Wikipedia's table changed shape: keep last week's list

// Weekly: names, provinces, elevations and coordinates from Wikipedia into mountains/{id}. Never touches the
// Climbs Committee's fields (type, trailClass, note); peaks that drop out of the top lose their rank only.
export async function refreshMountainsFrom(firestore, wikitext, now = FieldValue.serverTimestamp()) {
  const parsed = parsePeaks(wikitext);
  if (parsed.length < MIN_PARSED) throw new Error(`only ${parsed.length} peaks parsed`);
  const top = rankedPeaks(parsed, TOP);
  const keep = new Set(top.map((p) => p.id));
  const existing = await firestore.collection("mountains").select().get();
  const batch = firestore.batch();
  for (const { id, ...p } of top) batch.set(firestore.doc(`mountains/${id}`), { ...p, source: "wikipedia", refreshedAt: now }, { merge: true });
  for (const d of existing.docs) if (!keep.has(d.id)) batch.update(d.ref, { rank: FieldValue.delete(), refreshedAt: now });
  await batch.commit();
  return { parsed: parsed.length, saved: top.length };
}

export const refreshMountains = onSchedule(
  { schedule: "every monday 04:00", timeZone: "Asia/Manila" },
  async () => {
    const res = await fetch(SOURCE, { headers: { "user-agent": "mms-site-mountains/1.0" } });
    if (!res.ok) throw new Error(`Wikipedia answered ${res.status}`);
    const result = await refreshMountainsFrom(db, (await res.json()).parse.wikitext);
    logger.info("mountains refreshed", result);
  },
);
