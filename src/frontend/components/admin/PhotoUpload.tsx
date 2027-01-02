import UploadProgress from '../UploadProgress';
import type { usePhotoBatch } from './usePhotoBatch';

// The upload button, progress bar and result line shared by the photo fields.
export default function PhotoUpload({ id, batch, onAdded }: { id: string; batch: ReturnType<typeof usePhotoBatch>; onAdded: (links: string[]) => void }) {
  const { status, progress, busy, add } = batch;
  return (
    <>
      <label className="btn" htmlFor={`${id}-files`}>Upload photos</label>
      <input id={`${id}-files`} className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy}
        onChange={(e) => { const f = e.target.files ? [...e.target.files] : []; e.target.value = ''; void add(f).then((links) => { if (links.length) onAdded(links); }); }} />
      <UploadProgress value={progress} label="Uploading photos" />
      <p className={status.failed ? 'field-error' : 'climb-muted'} role={status.failed ? 'alert' : 'status'}>{status.text}</p>
    </>
  );
}
