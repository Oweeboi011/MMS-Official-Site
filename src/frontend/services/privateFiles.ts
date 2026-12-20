// Opens a private upload (receipt, medical certificate) signed in, so storage.rules decide who sees it. TCom on a
// Training record gets it through openTrainingFile instead: storage.rules can't check the climb type (ADR 0020).
import { getBlob, ref } from 'firebase/storage';
import { storagePathOf } from '../lib/storageUrl';
import { firebase } from './firebase';
import { bucket } from './uploads';

async function viaTraining(path: string): Promise<Blob> {
  const { getFunctions, httpsCallable } = await import('firebase/functions');
  const call = httpsCallable<{ path: string }, { contentType: string; data: string }>(getFunctions(firebase().app, 'asia-southeast1'), 'openTrainingFile');
  const { data } = await call({ path });
  return new Blob([Uint8Array.from(atob(data.data), (c) => c.charCodeAt(0))], { type: data.contentType });
}

export async function privateFileBlob(url: string): Promise<Blob> {
  const path = storagePathOf(url);
  if (!path) throw new Error('This file link is not one of the site’s uploads.');
  return getBlob(ref(bucket(), path)).catch((e: { code?: string }) => {
    if (e.code === 'storage/unauthorized') return viaTraining(path);
    throw e;
  });
}

export const privateFileBlobUrl = async (url: string) => URL.createObjectURL(await privateFileBlob(url));
