import { useCallback, useState } from 'react';
import type { ClimbDetail } from '../../data/climbDetail';
import { climbRsvpId } from '../../data/eventRsvp';
import { loadNotifyList, type Waiting } from '../../services/notifyList';
import DataTable from '../DataTable';
import { useAdminList } from './useAdminList';

// Who asked to hear when registration opens; copy the emails into a BCC until climb emails (Brevo) are on.
export default function NotifyListPanel({ climb }: { climb: ClimbDetail | null | undefined }) {
  const id = climb ? climbRsvpId(climb) : null;
  const load = useCallback((): Promise<Waiting[]> => (id ? loadNotifyList(id) : Promise.resolve([])), [id]);
  const { rows, message } = useAdminList(load);
  const [copied, setCopied] = useState('');
  if (!rows?.length) return message ? <p role="status">{message}</p> : null;
  const emails = rows.map((r) => r.email).filter(Boolean).join(', ');
  const failed = () => setCopied('Copy failed: select them in the table.');
  const copy = () => (navigator.clipboard?.writeText ? navigator.clipboard.writeText(emails).then(() => setCopied('Emails copied.'), failed) : Promise.resolve(failed()));
  return (
    <details className="register-section">
      <summary><strong>Waiting for registration</strong> · {rows.length}</summary>
      <p><button type="button" className="chip" onClick={() => void copy()}>Copy emails (for BCC)</button> <span role="status">{copied}</span></p>
      <DataTable caption="People waiting for registration to open" head={['Name', 'Email']}>
        {rows.map((r) => <tr key={r.uid}><th scope="row">{r.name || '—'}</th><td>{r.email}</td></tr>)}
      </DataTable>
    </details>
  );
}
