import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { dateLabel } from '../../data/entryBlocks';
import { eventPath } from '../../data/eventPaths';
import { eventId } from '../../data/eventRsvp';
import type { TraineeRow } from '../../data/traineeTracker';
import type { UserRow } from '../../data/users';
import type { CalendarEvent } from '../../lib/monthGrid';
import { peso } from '../../lib/peso';
import { loadUser } from '../../services/users';
import Modal from '../Modal';
import Avatar from '../Avatar';
import MemberDetailsPanel from './MemberDetailsPanel';
import { UserClimbs } from './UserDetail';

function mark(row: TraineeRow, s: CalendarEvent): string {
  const id = eventId(s);
  if (row.attended.includes(id)) return '✓ Attended';
  if (row.missed.includes(s)) return '⚠ Missed (required)';
  if (!row.entries[id]) return 'Not on this session';
  return (s.end || s.start) < new Date().toISOString().slice(0, 10) ? '✗ Not attended' : 'Upcoming';
}

const SessionLinks = ({ list, tone }: { list: CalendarEvent[]; tone: string }) => (
  <span className="trainee-chips">{list.map((s) => <Link key={eventId(s)} className={`trainee-badge ${tone}`} to={eventPath(s)}>{s.title} · {dateLabel(s.start, s.end)}</Link>)}</span>
);

// At a glance: required sessions already missed (red), required still ahead, other held sessions skipped.
function Missing({ row, sessions }: { row: TraineeRow; sessions: CalendarEvent[] }) {
  const ahead = row.missing.filter((s) => !row.missed.includes(s));
  const skipped = sessions.filter((s) => !s.required && row.entries[eventId(s)] && !row.attended.includes(eventId(s)) && (s.end || s.start) < new Date().toISOString().slice(0, 10));
  if (!row.missed.length && !ahead.length && !skipped.length) return <p><span className="trainee-badge is-done">✓ Nothing missing</span></p>;
  return (
    <div role="note" aria-label="What’s missing" className="aside-card">
      <h3 className="fee-group">What’s missing</h3>
      {row.missed.length > 0 && <p><strong>⚠ Missed, required ({row.missed.length}):</strong> <SessionLinks list={row.missed} tone="is-behind" /></p>}
      {ahead.length > 0 && <p><strong>Required, still ahead ({ahead.length}):</strong> <SessionLinks list={ahead} tone="" /></p>}
      {skipped.length > 0 && <p className="climb-muted">Other sessions skipped ({skipped.length}): <SessionLinks list={skipped} tone="" /></p>}
    </div>
  );
}

// Unpaid per Training record, each linked to its money tab.
function Balance({ row }: { row: TraineeRow }) {
  if (!row.balance) return null;
  return (
    <p role="note"><strong>⚠ Balance {peso(row.balance)}:</strong>{' '}
      <span className="trainee-chips">{row.dues.map((d, i) => <Link key={`${d.recordId}-${i}`} className="trainee-badge is-behind" to={`/admin/climbs/${encodeURIComponent(d.recordId)}?tab=money`}>{d.record} · {peso(d.amount)}</Link>)}</span>
    </p>
  );
}

function Progress({ row, sessions }: { row: TraineeRow; sessions: CalendarEvent[] }) {
  return (
    <div className="table-wrap">
      <table className="data-table tracker-detail">
        <caption>Sessions ({row.attended.length} of {sessions.length} attended)</caption>
        <thead><tr><th scope="col">Session</th><th scope="col">Date</th><th scope="col">Attendance</th></tr></thead>
        <tbody>{sessions.map((s) => (
          <tr key={eventId(s)} className={row.missed.includes(s) ? 'is-missed' : undefined}>
            <th scope="row"><Link to={eventPath(s)}>{s.title}</Link>{s.required ? ' ★' : ''}</th><td>{dateLabel(s.start, s.end)}</td><td>{mark(row, s)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

// Admins only (rules): the account, membership, climbs and the private contact / emergency / health panel.
function Account({ uid, label }: { uid: string; label: string }) {
  const [user, setUser] = useState<UserRow | null | undefined>(undefined);
  const [error, setError] = useState('');
  useEffect(() => { loadUser(uid).then(setUser, () => setError('Could not load the account.')); }, [uid]);
  if (error) return <p role="alert">{error}</p>;
  if (user === undefined) return <p role="status">Loading account…</p>;
  if (!user) return <p className="climb-muted">The account no longer exists.</p>;
  return (
    <>
      <dl className="receipt-grid"><div><dt>Email</dt><dd>{user.email}</dd></div></dl>
      <MemberDetailsPanel uid={uid} label={label} />
      <UserClimbs user={user} />
    </>
  );
}

function AccountSection({ row, admin }: { row: TraineeRow; admin: boolean }) {
  if (!row.uid) return <p className="climb-muted">No account: added by name only.</p>;
  if (!admin) return <p className="climb-muted">Account and contact details: admins only.</p>;
  return <Account uid={row.uid} label={row.name} />;
}

// The tracker's trainee: progress for every viewer; the account for admins.
export default function TraineeDetail({ row, nick = '', sessions, status, admin, onClose }: { row: TraineeRow; nick?: string; sessions: CalendarEvent[]; status: ReactNode; admin: boolean; onClose: () => void }) {
  return (
    <Modal title={nick ? `${row.name} “${nick}”` : row.name} onClose={onClose} wide>
      <div className="trainee-chips"><Avatar uid={row.uid} name={row.name} size="large" photo={Boolean(row.uid)} /><div>{status}</div></div>
      <Missing row={row} sessions={sessions} />
      <Balance row={row} />
      <Progress row={row} sessions={sessions} />
      <h3 className="fee-group">Account</h3>
      <AccountSection row={row} admin={admin} />
    </Modal>
  );
}
