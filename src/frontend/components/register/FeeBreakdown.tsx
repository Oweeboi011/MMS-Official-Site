import { expectedFees, feeItems, type FeeContext } from '../../data/feeEngine';
import { pesoLabel } from '../../data/feeModel';
import { feeLines, feeTotal, type FeeItem, type FeeLine } from '../../data/registration';
import { isTransportFee } from '../../data/travel';
import type { SectionProps } from './RegisterFields';
import { peso } from '../../lib/peso';


function party(n: number) {
  if (!n) return '';
  return ` · you + ${n} guest${n > 1 ? 's' : ''}`;
}

function Row({ fee, line, onToggle }: { fee: FeeItem; line: FeeLine; onToggle?: (on: boolean) => void }) {
  const text = (
    <span className="fee-row-text">
      <span className="fee-row-label">{fee.label}</span>
      {fee.note && <small>{fee.note}</small>}
    </span>
  );
  return (
    <li className={`fee-row${onToggle && line.selected ? ' is-on' : ''}`}>
      {onToggle
        ? <label className="fee-row-main"><input type="checkbox" checked={line.selected} onChange={(e) => onToggle(e.target.checked)} />{text}</label>
        : <span className="fee-row-main">{text}</span>}
      <span className="fee-row-amount">{pesoLabel(fee.amount)}</span>
    </li>
  );
}

// What you'll owe: included fees (the guest fee if you're a guest), then add-ons you tick, then the total.
export default function FeeBreakdown({ fees, startIso, form, set, userId, staff }: SectionProps & { fees: FeeItem[]; startIso: string; userId?: string; staff?: FeeContext['staff'] }) {
  if (!fees.length) return null;
  const lines = feeLines(fees, form.memberType, form.extras);
  const { tba } = feeTotal(lines);
  // Guests owe per-person fees too (an infant may be free by age); Training officers and speakers skip some lines.
  const reg = { id: 'new', userId, memberType: form.memberType, feeBreakdown: lines, guests: form.guests };
  const ctx = { fees, startIso, groups: {}, staff };
  const { total } = expectedFees(reg, ctx);
  const owes = new Set(feeItems(reg, ctx).filter((i) => !i.guestName).map((i) => i.label));
  const rows = fees.map((fee, i) => ({ fee, line: lines[i] }));
  const included = rows.filter(({ fee, line }) => (fee.isGuestFee ? line.selected : !fee.optional && owes.has(fee.label))); // members never see the guest fee
  const addOns = rows.filter(({ fee }) => fee.optional && !fee.isGuestFee && !isTransportFee(fee.label)); // the van: asked above
  return (
    <fieldset className="register-section">
      <legend>Fees</legend>
      {included.length > 0 && (
        <>
          <h3 className="fee-group">Included</h3>
          <ul className="fee-lines">{included.map((r) => <Row key={r.fee.label} {...r} />)}</ul>
        </>
      )}
      {addOns.length > 0 && (
        <>
          <h3 className="fee-group">Add-ons <small>tick what you’ll avail</small></h3>
          <ul className="fee-lines">{addOns.map((r) => <Row key={r.fee.label} {...r} onToggle={(on) => set('extras', { ...form.extras, [r.fee.label]: on })} />)}</ul>
        </>
      )}
      <p className="fee-total"><span>Total{party(form.guests.length)}</span><strong>{peso(total)}{tba ? ' + TBA' : ''}</strong></p>
      <p className="climb-muted">You can pay after registering. Payment details come with your confirmation.</p>
    </fieldset>
  );
}
