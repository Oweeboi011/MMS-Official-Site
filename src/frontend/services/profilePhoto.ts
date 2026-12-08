// Your own profile photo. New uploads are shared with signed-in members (member-photos: chats, tasks); a photo
// uploaded before that stays private (profile-photos: you and admins) until you upload again. Flag on memberDetails.
import { deleteField, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore/lite';
import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { compressImage } from '../lib/compressImage';
import { firebase } from './firebase';
import { readOnlyMessage, writesEnabled } from './firebaseEnv';
import { forgetMemberPhoto, memberPhotoRef } from './memberPhotos';
import { bucket } from './uploads';

const privateRef = (uid: string) => ref(bucket(), `profile-photos/${uid}/avatar`);
const detailsDoc = (uid: string) => doc(firebase().db, 'memberDetails', uid);

export interface MyPhoto { url: string; shared: boolean }

export async function myPhoto(uid: string): Promise<MyPhoto> {
  const d = (await getDoc(detailsDoc(uid))).data();
  if (!d?.hasPhoto) return { url: '', shared: false };
  const shared = d.photoShared === true;
  return { url: await getDownloadURL(shared ? memberPhotoRef(uid) : privateRef(uid)), shared };
}

// Consent to show your photo on public pages where an admin linked your account (Leadership). syncPublicPhoto acts on it.
export async function myPublicPhoto(uid: string): Promise<boolean> {
  return (await getDoc(detailsDoc(uid))).data()?.publicPhoto === true;
}

export async function setPublicPhoto(uid: string, on: boolean): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await setDoc(detailsDoc(uid), { publicPhoto: on || deleteField(), updatedAt: serverTimestamp() }, { merge: true });
}

export async function savePhoto(uid: string, original: File): Promise<MyPhoto> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const file = await compressImage(original);
  const snap = await uploadBytes(memberPhotoRef(uid), file, { contentType: file.type || undefined });
  await setDoc(detailsDoc(uid), { hasPhoto: true, photoShared: true, photoAt: serverTimestamp(), updatedAt: serverTimestamp() }, { merge: true });
  await deleteObject(privateRef(uid)).catch(() => undefined); // the old private copy, if any
  forgetMemberPhoto(uid);
  return { url: await getDownloadURL(snap.ref), shared: true };
}

export async function removePhoto(uid: string): Promise<void> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  await Promise.all([deleteObject(memberPhotoRef(uid)).catch(() => undefined), deleteObject(privateRef(uid)).catch(() => undefined)]);
  await setDoc(detailsDoc(uid), { hasPhoto: deleteField(), photoShared: deleteField(), photoAt: deleteField(), updatedAt: serverTimestamp() }, { merge: true });
  forgetMemberPhoto(uid);
}
