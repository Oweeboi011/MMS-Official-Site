import { climbStats, roleLabel } from '../data/memberRecord';
import { membershipLabel, NO_MEMBERSHIP, type Membership } from '../data/membership';
import type { MyClimb } from '../data/myClimbs';

const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;

// Membership, site access and climb numbers, on your Profile and in the admin's user view.
export default function MemberRecord({ role, groups, membership, rows }: { role: string; groups: string[]; membership?: Membership; rows: MyClimb[] | null }) {
  const s = rows ? climbStats(rows) : null;
  const n = (v: number | undefined) => (v === undefined ? '…' : String(v));
  return (
    <dl className="receipt-grid member-record">
      <div><dt>Membership</dt><dd>{membershipLabel(membership ?? NO_MEMBERSHIP)}</dd></div>
      <div><dt>Site access</dt><dd>{roleLabel(role, groups)}</dd></div>
      <div><dt>Climbs joined</dt><dd>{n(s?.joined)}</dd></div>
      <div><dt>Pending or waitlisted</dt><dd>{n(s?.open)}</dd></div>
      <div><dt>Cancelled</dt><dd>{n(s?.cancelled)}</dd></div>
      <div><dt>No-shows</dt><dd>{n(s?.noShows)}</dd></div>
      <div><dt>Paid in total</dt><dd>{s ? peso(s.paid) : '…'}</dd></div>
    </dl>
  );
}
