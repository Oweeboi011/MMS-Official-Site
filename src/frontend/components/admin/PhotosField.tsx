import { useState } from 'react';
import { uploadErrorText } from '../../lib/uploadError';
import UploadProgress from '../UploadProgress';
import { useUpload, type Uploader } from '../useUpload';

const linesOf = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

// Several climb photos: upload many at once (each becomes a public link) or paste links; thumbnails preview them.
export default function PhotosField({ id, label, hint, value, onChange, onUpload }: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; onUpload: Uploader }) {
  const [status, setStatus] = useState({ text: '', failed: false });
  const { progress, busy, run } = useUpload();
  const links = linesOf(value);
  const pick = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    const added: string[] = [];
    const failed: string[] = [];
    setStatus({ text: '', failed: false });
    await run(async (onProgress) => {
      for (const [i, file] of images.entries()) { // one bar for the batch: each photo is an equal share
        try { added.push(await onUpload(file, (f) => onProgress((i + f) / images.length))); } catch (e) { failed.push(`${file.name}: ${uploadErrorText(e)}`); }
      }
    });
    onChange([...links, ...added].join('\n'));
    setStatus(failed.length
      ? { text: `${added.length} of ${images.length} uploaded. Failed: ${failed.join(' · ')}`, failed: true }
      : { text: `✓ ${added.length} photo(s) uploaded. Save the form to keep them.`, failed: false });
  };
  return (
    <fieldset className="photos-field">
      <legend>{label}</legend>
      {links.length > 0 && (
        <ul className="photo-thumbs">
          {links.map((l, i) => (
            <li key={l}>
              <img src={l} alt={`Upload ${i + 1}`} loading="lazy" />
              <button type="button" className="link-button" onClick={() => onChange(links.filter((x) => x !== l).join('\n'))} aria-label={`Remove photo ${i + 1}`}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <label className="btn" htmlFor={`${id}-files`}>Upload photos</label>
      <input id={`${id}-files`} className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={busy}
        onChange={(e) => { const f = e.target.files ? [...e.target.files] : []; e.target.value = ''; void pick(f); }} />
      <UploadProgress value={progress} label="Uploading photos" />
      <div className="editor-field"><label htmlFor={id}>Or paste links (https), one per line</label><textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} /></div>
      {hint && <small>{hint}</small>}
      <p className={status.failed ? 'field-error' : 'climb-muted'} role={status.failed ? 'alert' : 'status'}>{status.text}</p>
    </fieldset>
  );
}
