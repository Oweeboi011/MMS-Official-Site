import { useState } from 'react';

const linesOf = (text: string) => text.split('\n').map((l) => l.trim()).filter(Boolean);

// Several climb photos: upload many at once (each becomes a public link) or paste links; thumbnails preview them.
export default function PhotosField({ id, label, hint, value, onChange, onUpload }: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; onUpload: (file: File) => Promise<string> }) {
  const [status, setStatus] = useState('');
  const links = linesOf(value);
  const pick = async (files: FileList | null) => {
    const images = [...(files ?? [])].filter((f) => f.type.startsWith('image/'));
    if (!images.length) return;
    const added: string[] = [];
    for (const [i, file] of images.entries()) {
      setStatus(`Uploading ${i + 1} of ${images.length}…`);
      try { added.push(await onUpload(file)); } catch { /* reported below */ }
    }
    onChange([...links, ...added].join('\n'));
    setStatus(added.length === images.length ? `${added.length} photo(s) added.` : `${added.length} of ${images.length} uploaded. Try the rest again.`);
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
      <input id={`${id}-files`} className="sr-only" type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e.target.files)} />
      <div className="editor-field"><label htmlFor={id}>Or paste links (https), one per line</label><textarea id={id} rows={3} value={value} onChange={(e) => onChange(e.target.value)} /></div>
      {hint && <small>{hint}</small>}
      <p className="climb-muted" role="status">{status}</p>
    </fieldset>
  );
}
