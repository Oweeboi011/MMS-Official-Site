import type { Uploader } from '../useUpload';
import PhotoUpload from './PhotoUpload';
import { usePhotoBatch } from './usePhotoBatch';

const linesOf = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

// Several climb photos: upload many at once (each becomes a public link) or paste links; thumbnails preview them.
export default function PhotosField({ id, label, hint, value, onChange, onUpload }: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; onUpload: Uploader }) {
  const batch = usePhotoBatch(onUpload);
  const links = linesOf(value);
  return (
    <fieldset className="photos-field">
      <legend>{label}</legend>
      {links.length > 0 && (
        <ul className="photo-thumbs">
          {links.map((l, i) => (
            <li key={l}>
              <img src={l} alt={`Upload ${i + 1}`} loading="lazy" />
              <button type="button" className="link-button" disabled={batch.busy} onClick={() => onChange(links.filter((x) => x !== l).join('\n'))} aria-label={`Remove photo ${i + 1}`}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <PhotoUpload id={id} batch={batch} onAdded={(added) => onChange([...links, ...added].join('\n'))} />
      <div className="editor-field"><label htmlFor={id}>Or paste links (https), one per line</label><textarea id={id} rows={3} value={value} disabled={batch.busy} onChange={(e) => onChange(e.target.value)} /></div>
      {hint && <small>{hint}</small>}
    </fieldset>
  );
}
