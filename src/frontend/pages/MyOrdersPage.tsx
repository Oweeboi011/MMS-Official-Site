import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import AccountTabs from '../components/AccountTabs';
import PageHero from '../components/PageHero';
import PayTo from '../components/PayTo';
import SignInForm from '../components/SignInForm';
import UploadProgress from '../components/UploadProgress';
import { useUpload } from '../components/useUpload';
import { canCancel, canPay, myOrdersSummary, PAYMENT_LABEL, type MerchOrder } from '../data/merch';
import { peso } from '../lib/peso';
import { RECEIPT_TYPES, uploadProblem } from '../data/requiredDocs';
import { uploadErrorText } from '../lib/uploadError';
import { cancelOrder, myOrders, payOrder } from '../services/merch';
import { useAccount } from '../services/useAccount';
import { useLoaded } from '../services/useSiteData';


// GCash details copied onto the order, then one receipt (a rejected one can be replaced).
function Pay({ order, uid, onDone }: { order: MerchOrder; uid: string; onDone: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [message, setMessage] = useState('');
  const { progress, busy, run } = useUpload();
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = file ? uploadProblem(file, 'receipt') : 'Attach your receipt (screenshot or PDF).';
    if (problem || !file) return setMessage(problem ?? '');
    setMessage('');
    try {
      await run((p) => payOrder(order, uid, file, p));
      onDone();
    } catch (err) {
      setMessage(`Not sent. ${uploadErrorText(err)}`);
    }
  };
  return (
    <form className="pay-form" onSubmit={(e) => void submit(e)} noValidate>
      <h3>Pay {peso(order.total)}</h3>
      <PayTo pay={order.payTo} what="item" />
      <label htmlFor={`rcpt-${order.id}`}>Receipt (photo or PDF)</label>
      <input id={`rcpt-${order.id}`} type="file" accept={RECEIPT_TYPES} disabled={busy} onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      <UploadProgress value={progress} label="Uploading receipt" />
      {message && <p className="field-error" role="alert">{message}</p>}
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send receipt'}</button>
    </form>
  );
}

function Order({ order, uid, onChange }: { order: MerchOrder; uid: string; onChange: () => void }) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const cancel = async () => {
    setBusy(true);
    try { await cancelOrder(order); onChange(); } catch (err) { setMessage(`Not cancelled. ${(err as Error).message}`); setBusy(false); }
  };
  return (
    <li className="climb-card">
      <h2><Link to={`/merch/${order.merchId}`}>{order.merchTitle}</Link></h2>
      <p>{order.items.map((l) => `${l.size} × ${l.qty}`).join(' · ')} · <strong>{peso(order.total)}</strong></p>
      <p><span className={`status-chip is-${order.status === 'cancelled' ? 'cancelled' : order.paymentStatus}`}>{order.status === 'cancelled' ? 'Cancelled' : PAYMENT_LABEL[order.paymentStatus]}</span>{order.claimedAt > 0 && ' · Claimed'}</p>
      {order.paymentStatus === 'rejected' && order.adminNotes && <p className="climb-notice" role="note">{order.adminNotes}</p>}
      {canPay(order) && <Pay order={order} uid={uid} onDone={onChange} />}
      {canCancel(order) && (confirm
        ? <p>Cancel this order? <button type="button" className="link-button" disabled={busy} onClick={() => void cancel()}>{busy ? 'Cancelling…' : 'Yes, cancel it'}</button> · <button type="button" className="link-button" disabled={busy} onClick={() => setConfirm(false)}>Keep it</button></p>
        : <p><button type="button" className="link-button" onClick={() => setConfirm(true)}>Cancel this order</button></p>)}
      {message && <p className="field-error" role="alert">{message}</p>}
    </li>
  );
}

function List({ uid, onChange }: { uid: string; onChange: () => void }) {
  const load = useCallback(() => myOrders(uid), [uid]);
  const orders = useLoaded(load);
  if (orders === undefined) return <p role="status">Loading your orders…</p>;
  if (!orders?.length) return <p>No orders yet. See <Link to="/activities/merch">MMS merch</Link>.</p>;
  const s = myOrdersSummary(orders);
  const live = orders.filter((o) => o.status !== 'cancelled');
  const cancelled = orders.filter((o) => o.status === 'cancelled');
  return (
    <>
      <p role="status">{s.orders} order{s.orders === 1 ? '' : 's'} · {s.toPay > 0 ? <strong className="dupe-tag">{peso(s.toPay)} to pay</strong> : 'nothing to pay'} · {peso(s.paid)} paid</p>
      {live.length > 0 && <ul className="climb-cards">{live.map((o) => <Order key={o.id} order={o} uid={uid} onChange={onChange} />)}</ul>}
      {cancelled.length > 0 && <details><summary>Cancelled orders ({cancelled.length})</summary><ul className="climb-cards">{cancelled.map((o) => <Order key={o.id} order={o} uid={uid} onChange={onChange} />)}</ul></details>}
    </>
  );
}

// A change remounts the list, so it loads again.
function Orders({ uid }: { uid: string }) {
  const [tick, setTick] = useState(0);
  return <List key={tick} uid={uid} onChange={() => setTick((t) => t + 1)} />;
}

function Body() {
  const state = useAccount();
  if (state.status === 'loading') return <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') return <Orders uid={state.account.uid} />;
  if (state.status === 'error') return <p role="alert">Couldn’t check your sign-in: {state.error}</p>;
  return <><p>Sign in to see your orders.</p><SignInForm /></>;
}

// /account/orders: merch pre-orders, pay and cancel (ADR 0017).
export default function MyOrdersPage() {
  return (
    <>
      <PageHero compact eyebrow="Account" title="My orders" intro="Your merch pre-orders: pay, check status, cancel." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell register-shell"><AccountTabs /><Body /></div></section></main>
    </>
  );
}
