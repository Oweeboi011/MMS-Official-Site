// Member uploads: receipts and required documents (storage.rules: own folder, create-only, ≤ 10 MB) + the registration update.
// Those are private: saved without a download token. Posters and QR codes are public links.
import { arrayUnion, doc, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore/lite';
import { connectStorageEmulator, getDownloadURL, getStorage, ref, uploadBytesResumable, type FirebaseStorage, type StorageReference } from 'firebase/storage';
import { compressImage } from '../lib/compressImage';
import { privateFileUrl } from '../lib/storageUrl';
import { firebase } from './firebase';
import { readOnlyMessage, storageBucket, useEmulators, writesEnabled } from './firebaseEnv';

let storage: FirebaseStorage | null = null;
export function bucket(): FirebaseStorage {
  if (storage) return storage;
  storage = getStorage(firebase().app, `gs://${storageBucket}`);
  storage.maxUploadRetryTime = 60_000; // a stalled upload fails within a minute (default ~10 min of silent retries)
  if (useEmulators) connectStorageEmulator(storage, '127.0.0.1', 9199);
  return storage;
}

interface Uploaded { url: string; fileName: string }
export type OnProgress = (fraction: number) => void; // 0..1 of the bytes sent

// Every upload goes through here: real progress from the resumable upload, and the Storage error when it fails.
async function send(target: StorageReference, file: File, onProgress?: OnProgress): Promise<void> {
  const task = uploadBytesResumable(target, file, { contentType: file.type || undefined });
  await new Promise<void>((resolve, reject) => {
    task.on('state_changed', (s) => onProgress?.(s.totalBytes ? s.bytesTransferred / s.totalBytes : 0), reject, () => resolve());
  });
  onProgress?.(1);
}

// Public files (posters, QR codes): the link anyone can open.
export async function putFile(target: StorageReference, file: File, onProgress?: OnProgress): Promise<string> {
  await send(target, file, onProgress);
  return getDownloadURL(target);
}

// Several files as one bar: each file's share of the bytes.
function combined(files: File[], onProgress?: OnProgress): (i: number) => OnProgress | undefined {
  if (!onProgress) return () => undefined;
  const total = files.reduce((n, f) => n + f.size, 0) || 1;
  const done = files.map(() => 0);
  return (i) => (f) => { done[i] = f * files[i].size; onProgress(done.reduce((a, b) => a + b, 0) / total); };
}

const safeName = (name: string) => name.replace(/[^\w.-]+/g, '_').slice(-80);

async function upload(prefix: string, climbId: string, uid: string, file: File, onProgress?: OnProgress): Promise<Uploaded> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const path = `${prefix}/${climbId}/${uid}/${Date.now()}_${safeName(file.name)}`;
  await send(ref(bucket(), path), file, onProgress);
  return { url: privateFileUrl(storageBucket, path), fileName: file.name }; // no token: rules decide who opens it
}

export interface PaymentInput { registrationId: string; climbId: string; uid: string; amount: number; previousPaid: number; note: string; files: File[]; onProgress?: OnProgress }

// One new unreviewed payment entry appended; amountPaid = previous + this (rules: memberAppendsOnePayment).
export async function submitPayment(p: PaymentInput): Promise<void> {
  const files = await Promise.all(p.files.map(compressImage));
  const part = combined(files, p.onProgress);
  const proofs = await Promise.all(files.map((f, i) => upload('payment-proofs', p.climbId, p.uid, f, part(i))));
  const entry = { amount: p.amount, proofs, submittedAt: Timestamp.now(), status: 'submitted', ...(p.note.trim() ? { note: p.note.trim().slice(0, 500) } : {}) };
  await updateDoc(doc(firebase().db, 'registrations', p.registrationId), {
    payments: arrayUnion(entry), paymentProofs: arrayUnion(...proofs), amountPaid: p.previousPaid + p.amount,
    paymentStatus: 'submitted', paymentSubmittedAt: serverTimestamp(), verifiedAt: null, verifiedBy: null, updatedAt: serverTimestamp(),
  });
}

// A merch order's receipt (storage.rules merch-receipts): private to the buyer and admins.
export async function uploadMerchReceipt(merchId: string, uid: string, file: File, onProgress?: OnProgress): Promise<Uploaded> {
  return upload('merch-receipts', merchId, uid, await compressImage(file), onProgress);
}

export async function submitDocument(registrationId: string, climbId: string, uid: string, prefix: string, field: string, file: File, onProgress?: OnProgress): Promise<void> {
  const uploaded = await upload(prefix, climbId, uid, await compressImage(file), onProgress);
  await updateDoc(doc(firebase().db, 'registrations', registrationId), { [field]: uploaded, updatedAt: serverTimestamp() });
}

// Calendar poster: shrunk in the browser, then public (storage.rules event-posters). Returns the image's https link.
export async function uploadPoster(uid: string, original: File, onProgress?: OnProgress): Promise<string> {
  if (!writesEnabled) throw new Error(readOnlyMessage);
  const file = await compressImage(original);
  return putFile(ref(bucket(), `event-posters/${uid}/${Date.now()}_${safeName(file.name)}`), file, onProgress);
}

// A poster from the admin editors: same public folder, under whoever is signed in.
export async function uploadMyPoster(original: File, onProgress?: OnProgress): Promise<string> {
  const uid = firebase().auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in again to upload.');
  return uploadPoster(uid, original, onProgress);
}
