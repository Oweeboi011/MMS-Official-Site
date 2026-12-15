// Opens a private upload (receipt, medical certificate) signed in, so storage.rules decide who sees it.
import { getBlob, ref } from 'firebase/storage';
import { storagePathOf } from '../lib/storageUrl';
import { bucket } from './uploads';

export async function privateFileBlobUrl(url: string): Promise<string> {
  const path = storagePathOf(url);
  if (!path) throw new Error('This file link is not one of the site’s uploads.');
  return URL.createObjectURL(await getBlob(ref(bucket(), path)));
}
