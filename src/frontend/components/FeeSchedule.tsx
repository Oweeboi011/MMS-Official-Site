import type { ClimbDetail } from '../data/climbDetail';
import DataTable from './DataTable';
import { feeModel, pesoLabel, sponsorNote } from '../data/feeModel';

// One table of fee lines; the schedule below groups and totals them.
export function FeeList({ items, caption }: { items: ClimbDetail['feeItems']; caption: string }) {
  return (
    <DataTable caption={caption} head={['Fee', 'Amount']} num={['Amount']}>
      {items.map((f, n) => <tr key={`${f.label}-${n}`}><th scope="row">{f.label}{f.session && <small className="cell-note">Session: {f.session}</small>}{f.traineesOnly && <small className="cell-note">Trainees only; officers and members joining don’t pay</small>}{f.speakersPay && <small className="cell-note">Speakers pay too</small>}{sponsorNote(f) && <small className="cell-note">{sponsorNote(f)}</small>}{f.note && <small className="cell-note">{f.note}</small>}</th><td className="num">{pesoLabel(f.amount)}</td></tr>)}
    </DataTable>
  );
}

// A climb's fee schedule (old app ClimbFeeBreakdown): required fees with their total, optional extras and the guest fee apart.
export default function FeeSchedule({ items }: { items: ClimbDetail['feeItems'] }) {
  const { required, optional, guest, total, memberTotal, joiningDiffers, hasTba, hasAmount } = feeModel(items);
  if (!items.length) return <p className="climb-muted">No fees set for this climb.</p>;
  const tba = hasTba && <small> (excl. TBA items)</small>;
  return (
    <>
      {required.length > 0 && <FeeList items={required} caption="Required fees" />}
      {hasAmount && <p className="fee-total"><span>{joiningDiffers ? 'Trainee total' : 'Member total'}{tba}</span><strong>{pesoLabel(String(total))}</strong></p>}
      {hasAmount && joiningDiffers && <p className="fee-total"><span>Members joining pay{tba}</span><strong>{pesoLabel(String(memberTotal))}</strong></p>}
      {optional.length > 0 && <><h3 className="fee-group">Optional, only if availed</h3><FeeList items={optional} caption="Optional fees" /></>}
      {guest && <p className="fee-guest">+ {pesoLabel(guest.amount)} {guest.label} for non-members</p>}
    </>
  );
}
