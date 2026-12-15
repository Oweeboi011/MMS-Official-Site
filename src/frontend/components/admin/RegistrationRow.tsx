import Avatar from '../Avatar';
import PrivateFileLink from '../PrivateFileLink';
import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { REG_STATUSES } from '../../data/adminRegistrations';
import { reviewRegistrationPayment, setAdminNotes, setRegistrationStatus } from '../../services/adminRegistrations';
import ReceiptButton from '../ReceiptModal';
import RowExtras from './RowExtras';
import SplitForm from './SplitForm';
import type { RowProps } from './rowProps';

const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;


function Payments({ reg, admin, run, busy, others }: RowProps) {
  if (!reg.payments.length) return <span className="climb-muted"> · no payment yet</span>;
  const reviewer = { name: admin.email, uid: admin.uid };
  return (
    <ul className="admin-payments">
      {reg.payments.map((p, i) => (
        <li key={i /* payment history has no ids; position is its identity */}>
          {peso(p.amount)} · {p.status}{p.note && ` · ${p.note}`}
          {p.proofs.map((r, j) => <Fragment key={r.url}> <PrivateFileLink url={r.url}>receipt {j + 1}</PrivateFileLink></Fragment>)}
          {p.status !== 'rejected' && !p.raw.paidBy && <SplitForm payer={reg} index={i} others={others ?? []} actor={admin.email} run={run} busy={busy} />}
          {p.status === 'submitted' && (
            <>
              {' '}<button type="button" className="chip" disabled={busy} onClick={() => run(() => reviewRegistrationPayment(reg, i, 'verified', reviewer))}>Verify</button>
              {' '}<button type="button" className="chip" disabled={busy} onClick={() => run(() => reviewRegistrationPayment(reg, i, 'rejected', reviewer))}>Reject</button>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

function Notes({ reg, run, busy }: RowProps) {
  const [text, setText] = useState(reg.notes);
  return (
    <div className="admin-notes">
      <label className="sr-only" htmlFor={`notes-${reg.id}`}>Notes on {reg.name}</label>
      <textarea id={`notes-${reg.id}`} rows={2} maxLength={2000} placeholder="Officer notes" value={text} onChange={(e) => setText(e.target.value)} />
      {text !== reg.notes && <button type="button" className="chip" disabled={busy} onClick={() => run(() => setAdminNotes(reg.id, text, `${reg.name} · ${reg.title}`))}>Save notes</button>}
    </div>
  );
}

// One registrant: status, payments (verify / reject), documents, notes. Shared by a climb's list and the all-registrations search.
export default function RegistrationRow(props: RowProps) {
  const { reg, run, busy, showClimb, select } = props;
  return (
    <tr>
      {select && <td><input type="checkbox" aria-label={`Select ${reg.name}`} checked={select.checked} onChange={(e) => select.toggle(e.target.checked)} /></td>}
      <td>
        <Avatar uid={typeof reg.raw.uid === 'string' ? reg.raw.uid : ''} name={reg.name} /> <strong>{reg.name}</strong>{reg.raw.addedByAdmin === true && <small> (walk-in)</small>}<br />
        <small>{[reg.memberType, reg.email, reg.mobile].filter(Boolean).join(' · ')}</small>
        {showClimb && <><br /><small><Link to={`/admin/climbs/${reg.climbId}`}>{reg.title}</Link> {reg.date}</small></>}
      </td>
      <td>
        <label className="sr-only" htmlFor={`st-${reg.id}`}>Status for {reg.name}</label>
        <select id={`st-${reg.id}`} value={reg.status} disabled={busy} onChange={(e) => run(() => setRegistrationStatus(reg.id, e.target.value, `${reg.name} · ${reg.title}`))}>
          {REG_STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </td>
      <td>{peso(reg.paid)} of {peso(reg.total)}{reg.tba ? ' + TBA' : ''}<Payments {...props} /><ReceiptButton row={reg} /><RowExtras {...props} /></td>
      <td>
        {reg.uploaded.length ? `${reg.uploaded.length} doc(s) uploaded` : 'No documents'}
        {!!props.missing?.length && <><br /><small className="doc-missing">Missing: {props.missing.join(', ')}</small></>}
        {reg.waiver ? <><br /><small>Waiver: {reg.waiver.name}</small></> : <><br /><small className="climb-muted">Waiver not signed</small></>}
        <Notes {...props} />
      </td>
    </tr>
  );
}
