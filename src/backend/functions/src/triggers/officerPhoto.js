import * as logger from "firebase-functions/logger";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { db } from "../shared/admin.js";

// An officer picks their Leadership card on My details (memberDetails.leadershipCard = officers/{id}): that choice is
// their consent to show their own uploaded photo publicly. The private photo stays private; a public copy is made.
export function photoPlan(before, after) {
  const prev = before?.leadershipCard || "";
  const card = after?.leadershipCard || "";
  const show = Boolean(card && after?.hasPhoto);
  return { clear: [prev !== card ? prev : "", card && !show ? card : ""].filter(Boolean), publish: show ? card : "" };
}

const folder = (id) => `officer-photos/${id}/`;

async function clear(id) {
  await getStorage().bucket().deleteFiles({ prefix: folder(id) });
  await db.doc(`officers/${id}`).update({ photo: FieldValue.delete() }).catch(() => undefined); // card may be gone
}

// ponytail: recopies on every details save (small file); last officer to pick a card wins it.
async function publish(uid, id, shared) {
  const [user, card] = await Promise.all([db.doc(`users/${uid}`).get(), db.doc(`officers/${id}`).get()]);
  if (!card.exists || !user.data()?.groups?.length) return; // only BOT, ExeCom and TCom members, real cards
  const bucket = getStorage().bucket();
  const src = bucket.file(`${shared ? "member-photos" : "profile-photos"}/${uid}/avatar`); // older uploads stay private-only
  const [[buf], [meta]] = await Promise.all([src.download(), src.getMetadata()]);
  await bucket.deleteFiles({ prefix: folder(id) });
  // A new name per upload, so browsers never show a stale photo; no download token (storage.rules: public read).
  const path = `${folder(id)}${Date.now()}`;
  await bucket.file(path).save(buf, { contentType: meta.contentType || "image/jpeg", metadata: { cacheControl: "public, max-age=86400" } });
  await card.ref.update({ photo: `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media` });
}

export const syncOfficerPhoto = onDocumentWritten(
  { document: "memberDetails/{uid}", database: "openclimbs" },
  async (event) => {
    const before = event.data?.before?.data?.();
    const after = event.data?.after?.data?.();
    const plan = photoPlan(before, after);
    try {
      for (const id of plan.clear) await clear(id);
      if (plan.publish) await publish(event.params.uid, plan.publish, after?.photoShared === true);
    } catch (err) {
      logger.error("[syncOfficerPhoto] failed", { uid: event.params.uid, err: err.message });
    }
  },
);
