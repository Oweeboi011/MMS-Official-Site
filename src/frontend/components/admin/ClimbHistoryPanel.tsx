import { useState } from 'react';
import type { AdminReg } from '../../data/adminRegistrations';
import { auditFor, type AuditEntry } from '../../services/auditLog';

const when = (ms: number) => (ms ? new Date(ms).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' }) : '');

type Load = { status: 'idle' | 'loading' } | { status: 'failed'; message: string } | { status: 'ready'; rows: AuditEntry[] };

// Old app per-climb history: the audit trail for this climb and its registrations. Loads only when opened (reads cost).
export default function ClimbHistoryPanel({ climbId, regs }: { climbId: string; regs: AdminReg[] }) {
  const [load, setLoad] = useState<Load>({ status: 'idle' });
  const open = () => {
    if (load.status !== 'idle' && load.status !== 'failed') return;
    setLoad({ status: 'loading' });
    auditFor([climbId, ...regs.map((r) => r.id)]).then(
      (rows) => setLoad({ status: 'ready', rows }),
      (e: Error) => setLoad({ status: 'failed', message: `Could not load history: ${e.message}` }),
    );
  };
  return (
    <details className="register-section" onToggle={(e) => { if (e.currentTarget.open) open(); }}>
      <summary><strong>Climb history</strong></summary>
      {load.status === 'loading' && <p role="status">Loading history…</p>}
      {load.status === 'failed' && <><p role="alert">{load.message}</p><button type="button" className="btn" onClick={open}>Retry loading history</button></>}
      {load.status === 'ready' && (load.rows.length === 0 ? <p className="climb-muted">Nothing logged for this climb yet.</p> : (
        <div className="admin-table card-table"><table>
          <caption className="sr-only">Changes to this climb and its registrations, newest first</caption>
          <thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">On</th></tr></thead>
          <tbody>{load.rows.map((e) => (
            <tr key={e.id}><td data-label="When">{when(e.createdAt)}</td><td data-label="Who">{e.actorName}</td><td data-label="Action">{e.action}{e.details && ` · ${e.details}`}</td><td data-label="On">{e.targetLabel || e.targetId}</td></tr>
          ))}</tbody>
        </table></div>
      ))}
    </details>
  );
}
