import { useState } from 'react';
import type { ClimbDetail } from '../../data/climbDetail';
import { isActiveRegistration, outstandingAfterVerification, receiptTotal, refundedTotal, type AdminReg } from '../../data/adminRegistrations';
import { pesoLabel } from '../../data/feeModel';
import FeeSchedule from '../FeeSchedule';
import ConfirmButton from '../ConfirmButton';
import GcashButton from '../GcashModal';
import { payToOr } from '../../data/payTo';
import { clearClimbPayTo } from '../../services/climbPrivate';
import { useClimbPayTo } from '../../services/useClimbPayTo';
import { useSiteSettings } from '../../services/useSiteData';
import AdminStats from './AdminStats';
import { peso } from '../../lib/peso';
import { isTraining } from '../../data/climbs';
import PrivateTrainingFees from '../PrivateTrainingFees';
import { FeeCollectionCard, MoneyCheckCard } from './ClimbMoneyCards';


// Who still owes money on this climb: active registrations with a balance, biggest first (old app BalanceDueTable).
function balancesDue(regs: AdminReg[]) {
  return regs
    .map((r) => ({ reg: r, balance: outstandingAfterVerification(r) }))
    .filter((b) => b.balance > 0 || b.reg.tba)
    .sort((a, b) => b.balance - a.balance);
}

// What a balance is made of, line by line (old app BalanceBreakdown); payments are lump sums, so one "Paid" line.
function Owed({ reg, balance }: { reg: AdminReg; balance: number }) {
  return (
    <details>
      <summary>{reg.name}</summary>
      <table className="balance-breakdown">
        <tbody>
          {reg.fees.map((l, i) => <tr key={`${l.label}-${i}`}><td>{l.label}</td><td>{pesoLabel(l.amount)}</td></tr>)}
          <tr><td>Verified payments</td><td>− {peso(receiptTotal(reg, 'verified'))}</td></tr>
          {refundedTotal(reg) > 0 && <tr><td>Refunds</td><td>+ {peso(refundedTotal(reg))}</td></tr>}
          <tr><td><strong>Remaining balance</strong></td><td><strong>{pesoLabel(String(balance))}</strong></td></tr>
        </tbody>
      </table>
    </details>
  );
}

function PaymentSchedule({ climb, registration, uid }: { climb: ClimbDetail | null | undefined; registration?: AdminReg; uid: string | null }) {
  if (!climb) return <p className="climb-muted">Loading…</p>;
  if (!isTraining(climb)) return <FeeSchedule items={climb.feeItems} />;
  if (registration?.ctx) return <FeeSchedule items={registration.ctx.fees} />;
  return <PrivateTrainingFees id={climb.id ?? ''} uid={uid}>{(fees) => <FeeSchedule items={fees} />}</PrivateTrainingFees>;
}

function HiddenAccount({ climb, onCleared }: { climb: ClimbDetail | null | undefined; onCleared: () => void }) {
  const id = climb?.id;
  if (!id || climb.payTo) return null;
  return (
    <>
      <p className="climb-muted">Hidden from the public: only this climb’s registrants and managers see it.</p>
      <ConfirmButton label="Use the MMS QR instead" title="Use the MMS QR?" confirm="Use the MMS QR" keep="Keep this account" action={() => clearClimbPayTo(id).then(onCleared)}>
        <p>This climb’s own GCash details are removed. Anyone who still owes will see the MMS QR.</p>
      </ConfirmButton>
    </>
  );
}

function GcashDetails({ climb }: { climb: ClimbDetail | null | undefined }) {
  const saved = useClimbPayTo(climb);
  const [cleared, setCleared] = useState(false);
  const own = cleared ? null : saved;
  const mms = useSiteSettings().payTo;
  if (own === undefined) return <p role="status">Loading…</p>;
  if (own === 'failed') return <p className="field-error" role="alert">GCash details didn’t load. Reload the page.</p>;
  const pay = payToOr(own, mms);
  if (!pay) return <p className="climb-muted">No GCash details: add the MMS QR in Site settings → Payment.</p>;
  return (
    <div className="pay-to">
      {pay.qrUrl && <img src={pay.qrUrl} alt="GCash / QR Ph code registrants pay to" width={160} height={160} loading="lazy" />}
      <p>{[pay.name, pay.number].filter(Boolean).join(' · ') || 'QR code only'}{!own && ' (MMS QR)'}</p>
      <p><GcashButton payTo={pay} /></p>
      {own && <HiddenAccount climb={climb} onCleared={() => setCleared(true)} />}
    </div>
  );
}

// The payments side of one climb: what it costs, where to pay, what has come in and who still owes (old app climb card).
export default function ClimbPayments({ climb, regs, uid = null }: { climb: ClimbDetail | null | undefined; regs: AdminReg[]; uid?: string | null }) {
  const live = regs.filter(isActiveRegistration);
  const expected = live.reduce((t, r) => t + r.total, 0);
  const recorded = live.reduce((t, r) => t + r.paid, 0);
  const due = balancesDue(live);
  const owed = due.reduce((t, r) => t + Math.round(r.balance * 100), 0) / 100;
  return (
    <details className="register-section climb-payments" open>
      <summary><strong>Payments and fees</strong> · {peso(recorded)} recorded</summary>
      <AdminStats items={[['Expected', peso(expected)], ['Recorded', peso(recorded)], ['Still owed', peso(owed), owed > 0], ['Registrants owing', String(due.length)]]} />
      <p className="climb-muted">Recorded payments include submissions awaiting verification. Balances only credit verified payments, after refunds.</p>
      <div className="panel-grid">
        <section className="panel">
          <h3>Fee schedule</h3>
          <PaymentSchedule climb={climb} registration={regs[0]} uid={uid} />
        </section>
        <section className="panel">
          <h3>GCash details</h3>
          <GcashDetails climb={climb} />
        </section>
      </div>
      <div className="panel-grid">
        <FeeCollectionCard regs={regs} />
        <MoneyCheckCard regs={regs} />
      </div>
      <section className="panel">
        <h3>Balances due</h3>
        {due.length === 0 ? <p className="climb-muted">No balances due based on verified payments.</p> : (
          <div className="admin-table"><table>
            <thead><tr><th scope="col">Registrant</th><th scope="col">Status</th><th scope="col" className="num">Verified payments</th><th scope="col" className="num">Total</th><th scope="col" className="num">Balance</th></tr></thead>
            <tbody>{due.map(({ reg, balance }) => (
              <tr key={reg.id}><td><Owed reg={reg} balance={balance} /></td><td><span className={`status-chip is-${reg.status}`}>{reg.status}</span></td><td className="num">{peso(receiptTotal(reg, 'verified'))}</td><td className="num">{peso(reg.total)}{reg.tba ? ' + TBA' : ''}</td><td className="num"><strong>{pesoLabel(String(balance))}</strong></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </section>
    </details>
  );
}
