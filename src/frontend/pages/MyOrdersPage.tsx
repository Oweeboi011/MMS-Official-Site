import { useCallback, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import AccountTabs from '../components/AccountTabs';
import PageHero from '../components/PageHero';
import PayTo from '../components/PayTo';
import SignInForm from '../components/SignInForm';
import UploadProgress from '../components/UploadProgress';
import { useUpload } from '../components/useUpload';
import { canCancel, canPay, PAYMENT_LABEL, toMerch, type MerchOrder } from '../data/merch';
import { RECEIPT_TYPES, uploadProblem } from '../data/requiredDocs';
import { uploadErrorText } from '../lib/uploadError';
import { cancelOrder, myOrders, payOrder } from '../services/merch';
import { merchLoader } from '../services/publicData';
import { useAccount } from '../services/useAccount';
import { useLoaded } from '../services/useSiteData';

const peso = (n: number) => `₱${n.toLocaleString('en-PH')}`;

// GCash details from the item, then one receipt (a rejected one can be replaced).
function Pay({ order, uid, onDone }: { order: MerchOrder; uid: string; onDone: () => void }) {
  const load = useCallback(() => merchLoader(order.merchId), [order.merchId]);
  const doc = useLoaded(load);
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
      <PayTo pay={doc ? toMerch(order.merchId, doc).payTo : null} what="item" />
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
  const cancel = async () => {
    try { await cancelOrder(order); onChange(); } catch (err) { setMessage(`Not cancelled. ${(err as Error).message}`); }
  };
  return (
    <li className="climb-card">
      <h2><Link to={`/merch/${order.merchId}`}>{order.merchTitle}</Link></h2>
      <p>{order.items.map((l) => `${l.size} × ${l.qty}`).join(' · ')} · <strong>{peso(order.total)}</strong></p>
      <p><span className={`status-chip is-${order.status === 'cancelled' ? 'cancelled' : order.paymentStatus}`}>{order.status === 'cancelled' ? 'Cancelled' : PAYMENT_LABEL[order.paymentStatus]}</span></p>
      {order.paymentStatus === 'rejected' && order.adminNotes && <p className="climb-notice" role="note">{order.adminNotes}</p>}
      {canPay(order) && <Pay order={order} uid={uid} onDone={onChange} />}
      {canCancel(order) && <p><button type="button" className="link-button" onClick={() => void cancel()}>Cancel this order</button></p>}
      {message && <p className="field-error" role="alert">{message}</p>}
    </li>
  );
}

function List({ uid, onChange }: { uid: string; onChange: () => void }) {
  const load = useCallback(() => myOrders(uid), [uid]);
  const orders = useLoaded(load);
  if (orders === undefined) return <p role="status">Loading your orders…</p>;
  if (!orders?.length) return <p>No orders yet. See <Link to="/activities/merch">MMS merch</Link>.</p>;
  return <ul className="climb-cards">{orders.map((o) => <Order key={o.id} order={o} uid={uid} onChange={onChange} />)}</ul>;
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
