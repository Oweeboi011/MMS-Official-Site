import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { dateLabel } from '../../data/entryBlocks';
import { eventPath } from '../../data/eventPaths';
import { eventId } from '../../data/eventRsvp';
import type { TraineeRow } from '../../data/traineeTracker';
import type { UserRow } from '../../data/users';
import type { CalendarEvent } from '../../lib/monthGrid';
import { loadUser } from '../../services/users';
import Modal from '../Modal';
import ProfilePhoto from '../ProfilePhoto';
import MemberDetailsPanel from './MemberDetailsPanel';
import { UserClimbs } from './UserDetail';

function mark(row: TraineeRow, s: CalendarEvent): string {
  const id = eventId(s);
  if (row.attended.includes(id)) return '✓ Attended';
  if (row.missed.includes(s)) return '⚠ Missed (required)';
  return row.entries[id] ? 'Not marked' : 'Not on this session';
}

function Progress({ row, sessions }: { row: TraineeRow; sessions: CalendarEvent[] }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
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
      <div className="editor-actions">{row.uid && <ProfilePhoto uid={row.uid} forMember />}<div>{status}</div></div>
      <Progress row={row} sessions={sessions} />
      <h3 className="fee-group">Account</h3>
      <AccountSection row={row} admin={admin} />
    </Modal>
  );
}
