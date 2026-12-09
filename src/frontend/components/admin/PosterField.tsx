import { useState } from 'react';
import { posterLinkProblem, type FieldDef } from '../../data/contentEntries';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const linkProblem = (value: string, broken: string, noun: string) =>
  posterLinkProblem(value) || (broken === value && value ? `This link doesn’t open an image. Use a direct image link, or press Upload ${noun}.` : '');

// Say why an upload failed (read-only preview, signed out, too big) instead of a bare "try again".
export function uploadProblem(e: unknown): string {
  const code = (e as { code?: string } | undefined)?.code ?? '';
  if (code === 'storage/unauthorized') return 'Storage refused it: the image may be over 5 MB, or you were signed out. Sign in again or use a smaller image.';
  if (code === 'storage/retry-limit-exceeded' || code === 'storage/canceled') return 'The connection dropped. Try again.';
  return (e as Error)?.message || 'Try again.';
}

function useImageUpload(noun: string, onUpload: (file: File) => Promise<string>, onChange: (v: string) => void) {
  const [status, setStatus] = useState('');
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setStatus('Choose an image file (JPG, PNG or WebP).'); return; }
    setStatus('Uploading…');
    try { onChange(await onUpload(file)); setStatus(`${cap(noun)} added. Save the form to keep it.`); } catch (e) { setStatus(`Could not upload the ${noun}. ${uploadProblem(e)}`); }
  };
  return { status, setStatus, pick };
}

// One public image (poster, GCash QR): upload (shrunk, then public) or paste an https link; shows a preview.
export default function PosterField({ def, value, onChange, onUpload, noun = 'poster', banner = false }: { def: FieldDef; value: string; onChange: (v: string) => void; onUpload: (file: File) => Promise<string>; noun?: string; banner?: boolean }) {
  const { status, setStatus, pick } = useImageUpload(noun, onUpload, onChange);
  const [broken, setBroken] = useState('');
  const problem = linkProblem(value, broken, noun);
  const id = `ce-${def.key}`;
  return (
    <fieldset className={banner ? 'poster-field is-banner' : 'poster-field'}>
      <legend>{def.label}</legend>
      {value && !problem && <img className="poster-preview" src={value} alt={`${cap(noun)} preview`} onError={() => setBroken(value)} />}
      <label className="btn" htmlFor={`${id}-file`}>{value ? `Replace ${noun}` : `Upload ${noun}`}</label>
      <input id={`${id}-file`} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void pick(e.target.files?.[0])} />
      {value && <button type="button" className="link-button" onClick={() => { onChange(''); setStatus(`${cap(noun)} removed.`); }}>Remove {noun}</button>}
      <div className="editor-field"><label htmlFor={id}>Or paste an image link (https)</label><input id={id} type="url" value={value} aria-describedby={problem ? `${id}-problem` : undefined} onChange={(e) => onChange(e.target.value)} /></div>
      {problem && <p id={`${id}-problem`} className="field-error" role="alert">{problem}</p>}
      <p className="climb-muted" role="status">{status}</p>
    </fieldset>
  );
}
