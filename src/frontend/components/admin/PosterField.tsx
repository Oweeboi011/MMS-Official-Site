import { useState } from 'react';
import { posterLinkProblem, type FieldDef } from '../../data/contentEntries';
import { uploadErrorText } from '../../lib/uploadError';
import UploadProgress from '../UploadProgress';
import { useUpload, type Uploader } from '../useUpload';

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

const linkProblem = (value: string, broken: string, noun: string) =>
  posterLinkProblem(value) || (broken === value && value ? `This link doesn’t open an image. Use a direct image link, or press Upload ${noun}.` : '');

function useImageUpload(noun: string, onUpload: Uploader, onChange: (v: string) => void) {
  const [status, setStatus] = useState({ text: '', failed: false });
  const { progress, busy, run } = useUpload();
  const say = (text: string, failed = false) => setStatus({ text, failed });
  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) return say('Choose an image file (JPG, PNG or WebP).', true);
    say('');
    try { onChange(await run((p) => onUpload(file, p))); say(`✓ ${cap(noun)} uploaded. Save the form to keep it.`); } catch (e) { say(`Upload failed. ${uploadErrorText(e)}`, true); }
  };
  return { status, say, pick, progress, busy };
}

// One public image (poster, GCash QR): upload (shrunk, then public) or paste an https link; shows a preview.
export default function PosterField({ def, value, onChange, onUpload, noun = 'poster', banner = false }: { def: FieldDef; value: string; onChange: (v: string) => void; onUpload: Uploader; noun?: string; banner?: boolean }) {
  const { status, say, pick, progress, busy } = useImageUpload(noun, onUpload, onChange);
  const [broken, setBroken] = useState('');
  const problem = linkProblem(value, broken, noun);
  const id = `ce-${def.key}`;
  return (
    <fieldset className={banner ? 'poster-field is-banner' : 'poster-field'}>
      <legend>{def.label}</legend>
      {value && !problem && <img className="poster-preview" src={value} alt={`${cap(noun)} preview`} onError={() => setBroken(value)} />}
      <label className="btn" htmlFor={`${id}-file`}>{value ? `Replace ${noun}` : `Upload ${noun}`}</label>
      <input id={`${id}-file`} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void pick(f); }} />
      {value && <button type="button" className="link-button" disabled={busy} onClick={() => { onChange(''); say(`${cap(noun)} removed.`); }}>Remove {noun}</button>}
      <UploadProgress value={progress} label={`Uploading ${noun}`} />
      <div className="editor-field"><label htmlFor={id}>Or paste an image link (https)</label><input id={id} type="url" value={value} aria-describedby={problem ? `${id}-problem` : undefined} onChange={(e) => onChange(e.target.value)} /></div>
      {problem && <p id={`${id}-problem`} className="field-error" role="alert">{problem}</p>}
      <p className={status.failed ? 'field-error' : 'climb-muted'} role={status.failed ? 'alert' : 'status'}>{status.text}</p>
    </fieldset>
  );
}
