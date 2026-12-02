import { useState } from 'react';
import { posterLinkProblem, type FieldDef } from '../../data/contentEntries';

// A calendar poster: upload an image (shrunk, then public) or paste an https link; shows a preview.
export default function PosterField({ def, value, onChange, onUpload }: { def: FieldDef; value: string; onChange: (v: string) => void; onUpload: (file: File) => Promise<string> }) {
  const [status, setStatus] = useState('');
  const [broken, setBroken] = useState('');
  const problem = posterLinkProblem(value) || (broken === value && value ? 'This link doesn’t open an image. Use a direct image link, or press Upload poster.' : '');
  const id = `ce-${def.key}`;
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setStatus('Choose an image file (JPG, PNG or WebP).'); return; }
    setStatus('Uploading…');
    try { onChange(await onUpload(file)); setStatus('Poster added.'); } catch { setStatus('Could not upload the poster. Try again.'); }
  };
  return (
    <fieldset className="poster-field">
      <legend>{def.label}</legend>
      {value && !problem && <img className="poster-preview" src={value} alt="Poster preview" onError={() => setBroken(value)} />}
      <label className="btn" htmlFor={`${id}-file`}>{value ? 'Replace poster' : 'Upload poster'}</label>
      <input id={`${id}-file`} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e.target.files?.[0])} />
      {value && <button type="button" className="link-button" onClick={() => { onChange(''); setStatus('Poster removed.'); }}>Remove poster</button>}
      <div className="editor-field"><label htmlFor={id}>Or paste an image link (https)</label><input id={id} type="url" value={value} aria-describedby={problem ? `${id}-problem` : undefined} onChange={(e) => onChange(e.target.value)} /></div>
      {problem && <p id={`${id}-problem`} className="field-error" role="alert">{problem}</p>}
      <p className="climb-muted" role="status">{status}</p>
    </fieldset>
  );
}
