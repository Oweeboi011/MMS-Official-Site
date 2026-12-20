import { useState } from 'react';
import { DOC_TYPES, REQUIRED_DOCS, uploadProblem, type DocType } from '../../data/requiredDocs';
import { uploadErrorText } from '../../lib/uploadError';
import { submitDocument } from '../../services/uploads';
import PrivateFilePreview from '../PrivateFilePreview';
import UploadProgress from '../UploadProgress';
import { useUpload } from '../useUpload';
import type { RowProps } from './rowProps';

const fileOf = (raw: Record<string, unknown>, field: string) => {
  const v = raw[field] as { url?: unknown; fileName?: unknown } | undefined;
  return v && typeof v.url === 'string' ? { url: v.url, name: typeof v.fileName === 'string' ? v.fileName : 'Document' } : null;
};

// Required documents for one registrant (old AdminDocumentModal): view what they sent, or upload a paper copy or a
// walk-in's file on their behalf. Walk-ins have no account: their folder is the registration id (storage.rules).
export default function AdminDocs({ reg, run, busy, missing = [] }: RowProps) {
  const [open, setOpen] = useState('');
  const [message, setMessage] = useState('');
  const upload = useUpload();
  const folder = typeof reg.raw.userId === 'string' && reg.raw.userId ? reg.raw.userId : reg.id;
  const docs = REQUIRED_DOCS.filter((d) => reg.uploaded.includes(d.uploadField) || missing.includes(d.label));
  if (!docs.length) return <p className="climb-muted">This climb doesn’t ask for documents, and none were uploaded.</p>;
  const send = (d: DocType, file: File | undefined) => {
    if (!file) return;
    const problem = uploadProblem(file, 'document');
    if (problem) return setMessage(problem);
    setMessage('');
    run(async () => {
      try {
        await upload.run((p) => submitDocument(reg.id, reg.climbId, folder, d.prefix, d.uploadField, file, p));
      } catch (err) {
        setMessage(`Upload failed. ${uploadErrorText(err)}`);
        throw err;
      }
    });
  };
  const locked = busy || upload.busy;
  return (
    <div className="doc-uploads">
      <ul>
        {docs.map((d) => {
          const file = fileOf(reg.raw, d.uploadField);
          return (
            <li key={d.key}>
              <strong>{d.label}</strong>{' '}
              {file ? <button type="button" className="chip" onClick={() => setOpen(open === d.key ? '' : d.key)}>{open === d.key ? 'Hide' : `View ${file.name}`}</button> : <span className="doc-missing">Missing</span>}
              <label className="sr-only" htmlFor={`adoc-${d.key}-${reg.id}`}>{file ? 'Replace' : 'Upload'} {d.label} for {reg.name}</label>
              {' '}<input id={`adoc-${d.key}-${reg.id}`} type="file" accept={DOC_TYPES} disabled={locked} onChange={(e) => send(d, e.target.files?.[0])} />
              {file && open === d.key && <PrivateFilePreview url={file.url} label={d.label} />}
            </li>
          );
        })}
      </ul>
      <UploadProgress value={upload.progress} label="Uploading document" />
      {message && <p className="field-error" role="alert">{message}</p>}
      <p className="climb-muted">Uploading here replaces their copy. Photos are shrunk first; PDFs and Word files up to 10 MB.</p>
    </div>
  );
}
