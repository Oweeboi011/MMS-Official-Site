import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { missingDocs, type AdminReg } from '../../data/adminRegistrations';
import { canManageClimb } from '../../data/contentRights';
import type { Account } from '../../services/auth';
import { useAccount } from '../../services/useAccount';
import BulkBar from './BulkBar';
import RegistrationRow from './RegistrationRow';

interface Props { regs: AdminReg[]; admin: Account; run: (a: () => Promise<void>) => Promise<boolean>; busy: boolean; showClimb?: boolean; flags?: Map<string, { requires: Record<string, boolean> }> }

const PAGE = 25;

export default function RegistrationTable({ regs, admin, run, busy, showClimb, flags }: Props) {
  const [page, setPage] = useState(0);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  if (!regs.length) return <p>No registrations.</p>;
  const pages = Math.ceil(regs.length / PAGE);
  const at = Math.min(page, pages - 1);
  const shown = regs.slice(at * PAGE, (at + 1) * PAGE);
  const selected = regs.filter((r) => picked.has(r.id)); // filtered-out rows drop out of the selection
  const allShown = shown.every((r) => picked.has(r.id));
  const toggle = (ids: string[], on: boolean) => setPicked((cur) => {
    const next = new Set(cur);
    for (const id of ids) if (on) next.add(id); else next.delete(id);
    return next;
  });
  return (
    <>
    {selected.length > 0 && <BulkBar selected={selected} admin={admin} run={run} busy={busy} onDone={() => setPicked(new Set())} onClear={() => setPicked(new Set())} />}
    <div className="admin-table">
      <table>
        <thead><tr>
          <th scope="col"><input type="checkbox" aria-label="Select all on this page" checked={allShown} onChange={(e) => toggle(shown.map((r) => r.id), e.target.checked)} /></th>
          <th scope="col">Registrant</th><th scope="col">Status</th><th scope="col">Payments</th><th scope="col">Documents · notes</th>
        </tr></thead>
        <tbody>{shown.map((r) => <RegistrationRow key={r.id} reg={r} admin={admin} run={(a) => void run(a)} busy={busy} showClimb={showClimb} others={showClimb ? undefined : regs} missing={missingDocs(r, flags?.get(r.climbId))} select={{ checked: picked.has(r.id), toggle: (on) => toggle([r.id], on) }} />)}</tbody>
      </table>
    </div>
    {pages > 1 && (
      <p className="admin-pager" role="navigation" aria-label="Pages">
        <button type="button" className="chip" disabled={at === 0} onClick={() => setPage(at - 1)}>Previous</button>
        <span>{at * PAGE + 1}–{Math.min((at + 1) * PAGE, regs.length)} of {regs.length}</span>
        <button type="button" className="chip" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>Next</button>
      </p>
    )}
    </>
  );
}

// UI guard only; the rules decide. allow: who besides admins (e.g. contributors on climb pages).
export function AdminGate({ children, allow = (a) => a.role === 'admin' }: { children: (admin: Account) => ReactNode; allow?: (account: Account) => boolean }) {
  const state = useAccount();
  if (state.status === 'signedIn' && allow(state.account)) return children(state.account);
  if (state.status === 'loading') return <p role="status">Checking your sign-in…</p>;
  return <p>Admins only. <Link to="/admin">Sign in on the admin page</Link>.</p>;
}

// One climb's management pages: admins, and TCom when the climb is a Training record.
export function ClimbManagerGate({ training, children }: { training: boolean | undefined; children: (manager: Account) => ReactNode }) {
  const state = useAccount();
  if (state.status === 'loading' || training === undefined) return <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn' && canManageClimb({ role: state.account.role, groups: state.account.groups ?? [] }, training)) return children(state.account);
  return <p>Admins only{training ? ' (and TCom for trainings)' : ''}. <Link to="/account/sign-in">Sign in</Link>.</p>;
}
