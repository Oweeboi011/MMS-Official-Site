// Profile photos: one private file per member (storage.rules: owner, admins and officers read) and a hasPhoto flag on memberDetails.
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { compressImage } from '../lib/compressImage';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';
import { bucket } from './uploads';

const photoRef = (uid: string) => ref(bucket(), `profile-photos/${uid}/avatar`);
const detailsDoc = (uid: string) => doc(firebase().db, 'memberDetails', uid);

export async function myPhotoUrl(uid: string): Promise<string> {
  if (!(await getDoc(detailsDoc(uid))).data()?.hasPhoto) return '';
  return getDownloadURL(photoRef(uid));
}

const seen = new Map<string, Promise<string>>();
// Someone's photo for a thumbnail: '' when they have none or the viewer may not see it. Asked once per uid per visit.
export function photoUrlOf(uid: string): Promise<string> {
  if (!seen.has(uid)) seen.set(uid, Promise.resolve().then(() => getDownloadURL(photoRef(uid))).catch(() => ''));
  return seen.get(uid) as Promise<string>;
}

// Officers only (UI): the Leadership card that shows your photo publicly. '' = none. syncOfficerPhoto publishes it.
export async function myLeadershipCard(uid: string): Promise<string> {
  return String((await getDoc(detailsDoc(uid))).data()?.leadershipCard ?? '');
}

export async function setLeadershipCard(uid: string, card: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await setDoc(detailsDoc(uid), { leadershipCard: card || deleteField(), updatedAt: serverTimestamp() }, { merge: true });
}

export async function savePhoto(uid: string, original: File): Promise<string> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const file = await compressImage(original);
  const snap = await uploadBytes(photoRef(uid), file, { contentType: file.type || undefined });
  await setDoc(detailsDoc(uid), { hasPhoto: true, updatedAt: serverTimestamp() }, { merge: true });
  return getDownloadURL(snap.ref);
}

export async function removePhoto(uid: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await deleteObject(photoRef(uid));
  await setDoc(detailsDoc(uid), { hasPhoto: deleteField(), updatedAt: serverTimestamp() }, { merge: true });
}
