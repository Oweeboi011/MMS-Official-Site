import { useState } from 'react';
import { uploadErrorText } from '../../lib/uploadError';
import { useUpload, type Uploader } from '../useUpload';

// Uploads many images as one batch; `add` resolves to the links that made it, `status` says what failed and why.
export function usePhotoBatch(onUpload: Uploader) {
  const [status, setStatus] = useState({ text: '', failed: false });
  const { progress, busy, run } = useUpload();
  const add = async (files: File[]): Promise<string[]> => {
    if (!files.length) return [];
    const images = files.filter((f) => f.type.startsWith('image/'));
    const added: string[] = [];
    const failed = files.filter((f) => !images.includes(f)).map((f) => `${f.name}: not an image`);
    setStatus({ text: '', failed: false });
    await run(async (onProgress) => {
      for (const [i, file] of images.entries()) { // one bar for the batch: each photo is an equal share
        try { added.push(await onUpload(file, (f) => onProgress((i + f) / images.length))); } catch (e) { failed.push(`${file.name}: ${uploadErrorText(e)}`); }
      }
    });
    setStatus(failed.length
      ? { text: `${added.length} of ${files.length} uploaded. Failed: ${failed.join(' · ')}`, failed: true }
      : { text: `✓ ${added.length} photo(s) uploaded. Save the form to keep them.`, failed: false });
    return added;
  };
  return { status, progress, busy, add };
}
