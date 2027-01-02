import { useState, type FormEvent } from 'react';
import type { ClimbDetail } from '../../data/climbDetail';
import type { MyClimb } from '../../data/myClimbs';
import { DOC_TYPES, RECEIPT_TYPES, REQUIRED_DOCS, amountProblem, medCertNeededForPayment, parseAmount, uploadProblem } from '../../data/requiredDocs';
import { uploadErrorText } from '../../lib/uploadError';
import { optionalFees } from '../../data/feeEngine';
import { feeLines } from '../../data/registration';
import { isTransportFee } from '../../data/travel';
import { useClimbPayTo } from '../../services/useClimbPayTo';
import { setMyChoices } from '../../services/registrations';
import { submitDocument, submitPayment, type OnProgress } from '../../services/uploads';
import UploadProgress from '../UploadProgress';
import { useUpload } from '../useUpload';
import PayTo from '../PayTo';

const MED_CERT = REQUIRED_DOCS.find((d) => d.key === 'medicalCert')!;

const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

// Optional services the member is paying for; ticks change the balance once saved.
function Choices({ climb, picked, onChange, disabled }: { climb: ClimbDetail; picked: string[]; onChange: (p: string[]) => void; disabled: boolean }) {
  const fees = optionalFees(climb.feeItems).filter((f) => !isTransportFee(f.label)); // the van: Getting there
  if (!fees.length) return null;
  return (
    <fieldset>
      <legend>What you’re paying for</legend>
      {fees.map((f) => (
        <label key={f.label} className="consent-check">
          <input type="checkbox" checked={picked.includes(f.label)} disabled={disabled} onChange={(e) => onChange(e.target.checked ? [...picked, f.label] : picked.filter((l) => l !== f.label))} /> {f.label} ({f.amount})
        </label>
      ))}
    </fieldset>
  );
}

interface Props { row: MyClimb; climb: ClimbDetail; uid: string; onDone: () => void }

// ADR 0007: pay the MMS GCash / QR Ph account in your own app, then upload the receipt; an officer verifies it.
export default function PayForm({ row, climb, uid, onDone }: Props) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [cert, setCert] = useState<File | null>(null);
  const [picked, setPicked] = useState(row.choices);
  const changed = !same(picked, row.choices);
  const saveChoices = () => setMyChoices(row.id, feeLines(climb.feeItems, row.participant, Object.fromEntries(picked.map((l) => [l, true]))));
  const draft = async () => {
    try { await saveChoices(); onDone(); } catch (err) { setMessage(`Not saved. ${(err as Error).message}`); }
  };
  const needsCert = medCertNeededForPayment(climb.requiredDocs.map((d) => d.key), climb.feeItems, row.uploaded, [...row.fees, ...row.sponsored].map((l) => l.label));
  const [message, setMessage] = useState('');
  const { progress, busy, run } = useUpload();
  const pay = useClimbPayTo(climb);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const fileProblem = files.length ? files.map((f) => uploadProblem(f, 'receipt')).find(Boolean) : 'Attach your receipt (screenshot or PDF).';
    const certProblem = needsCert && (cert ? uploadProblem(cert, 'document') : 'Attach your medical certificate: this climb needs one before you pay.');
    const problem = amountProblem(amount) ?? fileProblem ?? (certProblem || null);
    if (problem) return setMessage(problem);
    setMessage('');
    try {
      await run(async (onProgress: OnProgress) => {
        if (changed) await saveChoices();
        // Certificate first, so a payment is never recorded without it; progress splits between the two.
        const share = cert && needsCert ? 0.3 : 0;
        if (cert && needsCert) await submitDocument(row.id, row.climbId, uid, MED_CERT.prefix, MED_CERT.uploadField, cert, (f) => onProgress(f * share));
        await submitPayment({ registrationId: row.id, climbId: row.climbId, uid, amount: parseAmount(amount), previousPaid: row.paid, note, files, onProgress: (f) => onProgress(share + f * (1 - share)) });
      });
      onDone();
    } catch (err) {
      setMessage(`Not sent. ${uploadErrorText(err)}`);
    }
  };
  return (
    <form className="pay-form" onSubmit={(e) => void submit(e)} noValidate>
      <h3>Pay</h3>
      <PayTo pay={pay} what="climb" />
      <Choices climb={climb} picked={picked} onChange={setPicked} disabled={busy} />
      <label htmlFor={`amt-${row.id}`}>Amount paid (₱)</label>
      <input id={`amt-${row.id}`} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <label htmlFor={`rcpt-${row.id}`}>Receipt (photo or PDF)</label>
      <input id={`rcpt-${row.id}`} type="file" accept={RECEIPT_TYPES} multiple onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
      {needsCert && (
        <>
          <label htmlFor={`cert-${row.id}`}>Medical certificate (required for this climb)</label>
          <input id={`cert-${row.id}`} type="file" accept={DOC_TYPES} onChange={(e) => setCert(e.target.files?.[0] ?? null)} />
          <small className="climb-muted">{MED_CERT.hint}</small>
        </>
      )}
      <label htmlFor={`note-${row.id}`}>Note (optional)</label>
      <input id={`note-${row.id}`} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      <UploadProgress value={progress} label="Uploading receipt" />
      {message && <p className="field-error" role="alert">{message}</p>}
      <div className="editor-actions">
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send payment'}</button>
        {changed && <button type="button" className="btn" disabled={busy} title="Save what you’re paying for now; upload the receipt later" onClick={() => void draft()}>Save draft</button>}
      </div>
    </form>
  );
}
