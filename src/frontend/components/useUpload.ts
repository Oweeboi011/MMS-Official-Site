import { useState } from 'react';

export type Uploader = (file: File, onProgress?: (fraction: number) => void) => Promise<string>;

// One upload at a time per field: progress 0..1 while it runs, null when idle. Errors go back to the caller to explain.
export function useUpload() {
  const [progress, setProgress] = useState<number | null>(null);
  const run = async <T,>(task: (onProgress: (fraction: number) => void) => Promise<T>): Promise<T> => {
    setProgress(0);
    try { return await task(setProgress); } finally { setProgress(null); }
  };
  return { progress, busy: progress !== null, run };
}
