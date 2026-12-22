import { useCallback, useEffect, useState } from 'react';
import PrivateFileLink from '../components/PrivateFileLink';
import { Link } from 'react-router-dom';
import AccountTabs from '../components/AccountTabs';
import PageHero from '../components/PageHero';
import SignInForm from '../components/SignInForm';
import DocUploads from '../components/myclimbs/DocUploads';
import EditDetails from '../components/myclimbs/EditDetails';
import ClimbLog from '../components/myclimbs/ClimbLog';
import PayForm from '../components/myclimbs/PayForm';
import Welcome from '../components/myclimbs/Welcome';
import WhatsNewBanner from '../components/myclimbs/WhatsNewBanner';
import RateClimb from '../components/myclimbs/RateClimb';
import PledgeForm from '../components/myclimbs/PledgeForm';
import TrainingAssignments from '../components/myclimbs/TrainingAssignments';
import VerifyEmailBanner from '../components/VerifyEmailBanner';
import { dueLabel, type ClimbDetail } from '../data/climbDetail';
import { isTraining } from '../data/climbs';
import { beforeYouGo, canCancel, draftCancellationPolicy, memberBalance, myClimbsSummary, nextSteps, progressSteps, submittedAmount, type MyClimb } from '../data/myClimbs';
import { cancelledTrainingNotice } from '../components/PrivateTrainingFees';
import ReceiptButton from '../components/ReceiptModal';
import { openNotifications } from '../lib/notificationsModal';
import { SITE_ORIGIN } from '../lib/siteUrl';
import { writesEnabled } from '../services/firebaseEnv';
import { cancelRegistration, myRegistrations } from '../services/registrations';
import { useAccount } from '../services/useAccount';
import { useClimb } from '../services/useClimb';
import { peso } from '../lib/peso';


function Cancel({ row, onDone }: { row: MyClimb; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [state, setState] = useState<{ busy: boolean; error: string }>({ busy: false, error: '' });
  if (!open) return <button type="button" className="btn" onClick={() => setOpen(true)}>Cancel registration</button>;
  const confirm = async () => {
    setState({ busy: true, error: '' });
    try {
      await cancelRegistration(row.id, reason);
      onDone();
    } catch (e) {
      setState({ busy: false, error: `Not cancelled: ${(e as Error).message}` });
    }
  };
  return (
    <div className="cancel-box">
      <p><strong>Refund policy (draft, pending officer approval):</strong></p>
      <ul>{draftCancellationPolicy.map((l) => <li key={l}>{l}</li>)}</ul>
      <label htmlFor={`reason-${row.id}`}>Reason (optional)</label>
      <textarea id={`reason-${row.id}`} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      {state.error && <p role="alert" className="field-error">{state.error}</p>}
      <div className="editor-actions">
        <button type="button" className="btn btn-dark" disabled={state.busy} onClick={() => void confirm()}>Yes, cancel</button>
        <button type="button" className="btn" disabled={state.busy} onClick={() => setOpen(false)}>Keep my slot</button>
      </div>
    </div>
  );
}

function Progress({ row, climb }: { row: MyClimb; climb: ClimbDetail | null | undefined }) {
  const steps = climb?.over === false ? progressSteps(row) : []; // past climbs: the timeline is just noise
  if (!steps.length) return null;
  const current = steps.findIndex((s) => !s.done);
  return <ol className="climb-progress" aria-label="Progress">{steps.map((s, i) => <li key={s.label} className={s.done ? 'is-done' : undefined} aria-current={i === current ? 'step' : undefined}>{s.label}</li>)}</ol>;
}

// Confirmed and not yet climbed: what is ready, plus pickup and the packing list.
function BeforeYouGo({ row, climb }: { row: MyClimb; climb: ClimbDetail }) {
  const items = climb.over ? [] : beforeYouGo(row, climb.requiredDocs);
  if (!items.length) return null;
  return (
    <details className="card-manage" open={items.some((i) => !i.done)}>
      <summary>Before you go</summary>
      <ul className="climb-progress is-list">{items.map((i) => <li key={i.label} className={i.done ? 'is-done' : undefined}>{i.label}</li>)}</ul>
      <p className="climb-links">{row.pickup && <span>Pickup: {row.pickup}</span>}<Link to={`/climbs/${row.climbId}`}>Packing list and itinerary</Link></p>
    </details>
  );
}

function NextSteps({ steps }: { steps: string[] }) {
  if (!steps.length) return null;
  return <ul className="next-steps" aria-label="Next steps">{steps.map((s) => <li key={s}>{s}</li>)}</ul>;
}

// #145: each payment and its verdict.
function PaymentLog({ row }: { row: MyClimb }) {
  if (!row.payments.length) return null;
  const label: Record<string, string> = { submitted: 'under review', verified: 'verified', rejected: 'not accepted' };
  return (
    <details className="payment-log">
      <summary>Payments ({row.payments.length})</summary>
      <ul>{row.payments.map((p, i) => <li key={i /* history order is its identity */}>{peso(p.amount)} · {label[p.status] ?? p.status}{p.note && ` · ${p.note}`}</li>)}</ul>
    </details>
  );
}

function Money({ row, balance }: { row: MyClimb; balance: number }) {
  const tba = row.tba ? ' + TBA' : '';
  return <p className="my-climb-money"><span>{row.pricingUnavailable ? 'Recorded total' : 'Total'} {peso(row.total)}{tba}</span><span>Paid {peso(submittedAmount(row))}</span>{row.refunded > 0 && <span>Refunded {peso(row.refunded)}</span>}<strong>{row.pricingUnavailable ? 'Balance at recorded prices' : 'Balance'} {peso(balance)}{tba}</strong></p>;
}

// #169 sent receipts + #141 printable waiver.
function Records({ row }: { row: MyClimb }) {
  return (
    <p className="climb-links">
      {row.receipts.map((r, i) => <PrivateFileLink key={r.url} url={r.url}>Receipt {i + 1}: {r.fileName}</PrivateFileLink>)}
      {row.waiver && <Link to={`/account/climbs/${row.id}/waiver`}>Signed waiver (print)</Link>}
      <ReceiptButton row={row} />
    </p>
  );
}

// After the climb: rate it (confirmed only). Before it ends: cancel.
function Closing({ row, over, uid, onChange }: { row: MyClimb; over: boolean; uid: string; onChange: () => void }) {
  if (over) return row.status === 'confirmed' ? <RateClimb row={row} uid={uid} /> : null;
  return canCancel(row, over) ? <Cancel row={row} onDone={onChange} /> : null;
}

function DueNote({ row, climb, balance }: { row: MyClimb; climb: ClimbDetail | null | undefined; balance: number }) {
  const live = ['pending', 'confirmed', 'waitlisted'].includes(row.status);
  if (!climb?.paymentDue || climb.cancelled || row.pricingUnavailable || balance <= 0 || !live || row.status === 'waitlisted') return null;
  return <p className="climb-muted">Please pay by {dueLabel(climb.paymentDue)}.</p>;
}

// Everything a member can do on a registration; hidden when writes are disabled.
function CardActions({ row, climb, uid, owes, onChange }: { row: MyClimb; climb: ClimbDetail; uid: string; owes: boolean; onChange: () => void }) {
  const live = ['pending', 'confirmed', 'waitlisted'].includes(row.status);
  return (
    <>
      <NextSteps steps={nextSteps(row, climb.requiredDocs.map((t) => t.uploadField))} />
      <BeforeYouGo row={row} climb={climb} />
      <PaymentLog row={row} />
      <Records row={row} />
      {live && (
        <details className="card-manage" open={owes}>
          <summary>Manage this registration</summary>
          <LiveActions row={row} climb={climb} uid={uid} owes={owes} onChange={onChange} />
        </details>
      )}
      <Closing row={row} over={climb.over} uid={uid} onChange={onChange} />
    </>
  );
}

function CancellationNotice({ climb }: { climb: ClimbDetail }) {
  return <p role="note">{isTraining(climb) ? cancelledTrainingNotice : 'This climb is cancelled. Do not pay. Contact the organizers about any payment already made.'}</p>;
}

function Card({ row, uid, onChange, readOnly }: { row: MyClimb; uid: string; onChange: () => void; readOnly: boolean }) {
  const climb = useClimb(row.climbId);
  const balance = memberBalance(row);
  const owes = balance > 0 || row.tba;
  return (
    <li className={`my-climb my-climb--${row.status}`}>
      <h2><Link to={`/climbs/${row.climbId}`}>{row.title}</Link></h2>
      <p className="my-climb-meta">
        {row.date && <span className="my-climb-date">{row.date}</span>}
        {row.statusLabel && <span className="my-climb-chip">{row.statusLabel}</span>}
        {row.paymentLabel && <span className="my-climb-chip is-payment">{row.paymentLabel}</span>}
        {row.pickup && <span className="my-climb-chip">Pickup: {row.pickup}</span>}
      </p>
      <Progress row={row} climb={climb} />
      <Money row={row} balance={balance} />
      {row.pricingUnavailable && <p className="climb-muted" role="status">Current fees are unavailable. These are the fees recorded on your registration, not a current quote.</p>}
      {climb?.cancelled && <CancellationNotice climb={climb} />}
      <DueNote row={row} climb={climb} balance={balance} />
      {climb && !climb.cancelled && !readOnly ? <CardActions row={row} climb={climb} uid={uid} owes={owes} onChange={onChange} /> : <><PaymentLog row={row} /><Records row={row} /></>}
    </li>
  );
}

// What a member can still do on a pending / confirmed / waitlisted registration.
function LiveActions({ row, climb, uid, owes, onChange }: { row: MyClimb; climb: ClimbDetail; uid: string; owes: boolean; onChange: () => void }) {
  const feeItems = isTraining(climb) ? row.trainingFees : climb.feeItems;
  return (
    <>
      <DocUploads row={row} climb={climb} uid={uid} onDone={onChange} />
      {owes && !row.pricingUnavailable && (feeItems
        ? <PayForm row={row} climb={{ ...climb, feeItems }} uid={uid} onDone={onChange} />
        : <p className="climb-muted">Contact an officer for current payment instructions.</p>)}
      {climb.drive && <PledgeForm row={row} drive={climb.drive} onDone={onChange} />}
      <EditDetails row={row} onDone={onChange} />
    </>
  );
}

function Summary({ rows }: { rows: MyClimb[] }) {
  const s = myClimbsSummary(rows);
  if (!s.active) return null;
  return (
    <p role="status">
      {s.active} active registration{s.active === 1 ? '' : 's'} · {s.toPay > 0 ? <strong className="dupe-tag">{peso(s.toPay)} still to pay</strong> : 'nothing left to pay'}{s.tba && ' (plus fees still TBA)'}
    </p>
  );
}

function List({ uid, readOnly }: { uid: string; readOnly: boolean }) {
  const [rows, setRows] = useState<MyClimb[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => {
    myRegistrations(uid).then(setRows, (e: Error) => setError(`Couldn’t load your climbs: ${e.message}`));
  }, [uid]);
  useEffect(load, [load]);
  if (error) return <p role="alert">{error}</p>;
  if (!rows) return <p role="status">Loading your climbs…</p>;
  if (!rows.length) return <><p>No registrations yet.</p><Link className="btn btn-primary" to="/activities/open-climbs">Find a climb</Link></>;
  return <><Summary rows={rows} /><ul className="my-climbs">{rows.map((r) => <Card key={r.id} row={r} uid={uid} onChange={load} readOnly={readOnly} />)}</ul><ClimbLog rows={rows} /></>;
}

function Body() {
  const state = useAccount();
  if (state.status === 'loading') return <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') return <>
    <VerifyEmailBanner account={state.account} />
    <Welcome />
    <p><Link to="/account/whats-new">What’s new</Link> · <button type="button" className="link-button" onClick={openNotifications}>Notifications</button></p>
    <WhatsNewBanner />
    {!writesEnabled && <p className="climb-notice" role="note">This build is read-only. You can view your registrations here, but payments, uploads and changes must be made on the <a href={`${SITE_ORIGIN}/account/climbs`}>official MMS site</a>.</p>}
    <TrainingAssignments uid={state.account.uid} />
    <List key={state.account.uid} uid={state.account.uid} readOnly={!writesEnabled} />
  </>;
  if (state.status === 'error') return <p role="alert">Couldn’t check your sign-in: {state.error}</p>;
  return <><p>Sign in to see your climbs.</p><SignInForm /></>;
}

export default function MyClimbsPage() {
  return (
    <>
      <PageHero compact eyebrow="Account" title="My climbs" intro="Your registrations, what you owe, and cancellations." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell register-shell"><AccountTabs /><Body /></div></section></main>
    </>
  );
}
