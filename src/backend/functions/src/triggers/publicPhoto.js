import * as logger from "firebase-functions/logger";
import { onDocumentWritten } from "firebase-functions/v2/firestore";
import { FieldValue } from "firebase-admin/firestore";
import { getStorage } from "firebase-admin/storage";
import { db } from "../shared/admin.js";

// A member ticks "Show my photo on public pages" on My details (memberDetails.publicPhoto): their consent.
// A public copy then shows on every Leadership card an admin linked to their account (officers.uid).
export const showsPublicly = (d) => Boolean(d?.publicPhoto === true && d?.hasPhoto);

const folder = (uid) => `public-photos/${uid}/`;
// publicPhotos/{uid} (no client access): the member's current public URL and file, so a newly linked card can show it.
const urlDoc = (uid) => db.doc(`publicPhotos/${uid}`);
const linkedCards = (uid) => db.collection("officers").where("uid", "==", uid).get();

// Cards blank or still on this member's previous copy take the new one; an admin's own upload is never touched.
async function swapCards(uid, from, to) {
  const cards = await linkedCards(uid);
  const ours = cards.docs.filter((c) => (to && !c.data().photo) || (from && c.data().photo === from));
  await Promise.all(ours.map((c) => c.ref.update({ photo: to ?? FieldValue.delete() })));
}

// What a write changed that the public copy depends on: consent, having a photo, or a new upload (photoAt).
const PHOTO_KEYS = ["publicPhoto", "hasPhoto", "photoShared", "photoAt"];
const stamp = (v) => (v && typeof v.toMillis === "function" ? v.toMillis() : v);
export const photoChanged = (before, after) => PHOTO_KEYS.some((k) => stamp(before?.[k]) !== stamp(after?.[k]));

async function publish(uid, shared) {
  const bucket = getStorage().bucket();
  const src = bucket.file(`${shared ? "member-photos" : "profile-photos"}/${uid}/avatar`); // older uploads stay private-only
  const [[buf], [meta]] = await Promise.all([src.download(), src.getMetadata()]);
  // A new name per upload, so browsers never show a stale photo; no download token (storage.rules: public read).
  const path = `${folder(uid)}${Date.now()}`;
  await bucket.file(path).save(buf, { contentType: meta.contentType || "image/jpeg", metadata: { cacheControl: "public, max-age=86400" } });
  const url = `https://firebasestorage.googleapis.com/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media`;
  const old = (await urlDoc(uid).get()).data();
  await urlDoc(uid).set({ url, path });
  await swapCards(uid, old?.url, url);
  if (old?.path) await bucket.file(old.path).delete().catch(() => undefined); // only the replaced file, after the swap
}

async function withdraw(uid) {
  const url = (await urlDoc(uid).get()).data()?.url;
  if (!url) return;
  await urlDoc(uid).delete();
  await swapCards(uid, url, undefined);
  await getStorage().bucket().deleteFiles({ prefix: folder(uid) });
}

export const syncPublicPhoto = onDocumentWritten(
  { document: "memberDetails/{uid}", database: "openclimbs" },
  async (event) => {
    const before = event.data?.before?.data?.();
    const after = event.data?.after?.data?.();
    const { uid } = event.params;
    if (!photoChanged(before, after)) return; // other details saves: no copy, no card writes
    try {
      if (showsPublicly(after)) await publish(uid, after.photoShared === true);
      else await withdraw(uid);
    } catch (err) {
      logger.error("[syncPublicPhoto] failed", { uid, err: err.message });
    }
  },
);

// A card's account changed: the new member's public copy if they show one, else drop the old member's copy
// (never an admin's own upload). undefined = leave the photo alone.
function linkPlan(card, oldUrl, newUrl) {
  const ours = !card.photo || (oldUrl && card.photo === oldUrl); // blank or the previous member's copy, never an admin upload
  if (!ours) return undefined;
  if (newUrl) return newUrl;
  return card.photo ? FieldValue.delete() : undefined;
}

// The card's old and new account, or null when the account didn't change (also stops the loop: our photo updates keep it).
function accountChange(event) {
  const after = event.data?.after?.data?.();
  const was = event.data?.before?.data?.()?.uid || "";
  return after && was !== (after.uid || "") ? { after, was } : null;
}

const urlOf = async (uid) => (uid ? (await urlDoc(uid).get()).data()?.url : undefined);

// An admin links or relinks a card's account.
export const linkPublicPhoto = onDocumentWritten(
  { document: "officers/{id}", database: "openclimbs" },
  async (event) => {
    const change = accountChange(event);
    if (!change) return;
    try {
      const photo = linkPlan(change.after, await urlOf(change.was), await urlOf(change.after.uid));
      if (photo !== undefined) await event.data.after.ref.update({ photo });
    } catch (err) {
      logger.error("[linkPublicPhoto] failed", { id: event.params.id, err: err.message });
    }
  },
);
