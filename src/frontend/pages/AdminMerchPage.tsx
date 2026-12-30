import { useCallback, useState } from 'react';
import PrivateFileLink from '../components/PrivateFileLink';
import { Link, useParams } from 'react-router-dom';
import AdminStats from '../components/admin/AdminStats';
import MerchCostsPanel from '../components/admin/MerchCostsPanel';
import { AdminGate } from '../components/admin/RegistrationTable';
import { useAdminList } from '../components/admin/useAdminList';
import ConfirmForm from '../components/ConfirmForm';
import DataTable from '../components/DataTable';
import ModalButton from '../components/ModalButton';
import PageHero from '../components/PageHero';
import { canPay, filterOrders, ORDER_VIEWS, ordersCsv, PAYMENT_LABEL, sizeTotals, toClaim, type MerchOrder } from '../data/merch';
import { peso } from '../lib/peso';
import { downloadCsv } from '../lib/download';
import type { Account } from '../services/auth';
import { itemOrders, merchItem, reviewOrder, setClaimed, setOrderNotes } from '../services/merch';
import { useLoaded } from '../services/useSiteData';

type Run = (a: () => Promise<void>) => Promise<boolean>;

function Row({ o, admin, run, busy }: { o: MerchOrder; admin: Account; run: Run; busy: boolean }) {
  const [notes, setNotes] = useState(o.adminNotes);
  const live = o.status === 'pending';
  return (
    <tr>
      <th scope="row">{o.name}<br /><small>{o.email}{o.mobile && ` · ${o.mobile}`}</small></th>
      <td>{o.items.map((l) => `${l.size} × ${l.qty}`).join(', ')}</td>
      <td className="num">{peso(o.total)}</td>
      <td>{live ? PAYMENT_LABEL[o.paymentStatus] : 'Cancelled'}{o.claimedAt > 0 && ' · Claimed'}{o.receipt && <> · <PrivateFileLink url={o.receipt.url}>Receipt</PrivateFileLink></>}</td>
      <td>
        {live && o.paymentStatus === 'submitted' && (
          <>
            <button type="button" className="chip" disabled={busy} onClick={() => void run(() => reviewOrder(o, 'verified', admin.email))}>Verify</button>{' '}
            <ModalButton label="Reject" title={`Reject payment · ${o.name}`} disabled={busy} busy={busy}>{(close) => (
              <ConfirmForm label="Reject payment" busy={busy} run={run} action={() => reviewOrder(o, 'rejected', admin.email)} close={close}>
                <p>The {peso(o.total)} receipt will be marked rejected. {o.name} can send another one, or cancel the order.</p>
                <p>{o.adminNotes ? `They will see your note: “${o.adminNotes}”` : 'You have no note for them. Close this and add one in the row to say why.'}</p>
              </ConfirmForm>
            )}</ModalButton>
          </>
        )}
        {live && o.paymentStatus === 'verified' && <button type="button" className="chip" disabled={busy} onClick={() => void run(() => setClaimed(o, !o.claimedAt))}>{o.claimedAt ? 'Undo claimed' : 'Mark claimed'}</button>}
        <input aria-label={`Note for ${o.name}`} value={notes} maxLength={1000} disabled={busy} placeholder="Note (buyer sees it if rejected)"
          onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== o.adminNotes && void run(() => setOrderNotes(o, notes))} />
      </td>
    </tr>
  );
}

function Orders({ id, title, admin }: { id: string; title: string; admin: Account }) {
  const load = useCallback(() => itemOrders(id), [id]);
  const { rows, message, busy, run } = useAdminList(load);
  const [view, setView] = useState('');
  const [text, setText] = useState('');
  if (!rows) return <p role="status">{message || 'Loading orders…'}</p>;
  const live = rows.filter((o) => o.status === 'pending');
  const sizes = sizeTotals(rows);
  const paid = live.filter((o) => o.paymentStatus === 'verified').reduce((n, o) => n + o.total, 0);
  const toCheck = live.filter((o) => o.paymentStatus === 'submitted').length;
  const unpaid = rows.filter(canPay).length;
  const unclaimed = toClaim(rows).length;
  const shown = filterOrders(rows, view, text);
  return (
    <>
      <AdminStats items={[['Orders', String(live.length)], ['Pieces', String(sizes.reduce((n, s) => n + s.all, 0))], ['Paid', peso(paid)], ['To check', String(toCheck), toCheck > 0], ['Not paid yet', String(unpaid), unpaid > 0], ['Paid, not claimed', String(unclaimed)]]} />
      <MerchCostsPanel id={id} paid={paid} run={run} busy={busy} />
      <div className="editor-actions"><button type="button" className="btn" disabled={!shown.length} onClick={() => downloadCsv(`${title} orders`, ordersCsv(shown))}>Download CSV ({shown.length})</button></div>
      {sizes.length > 0 && (
        <DataTable caption="Pieces per size (for the supplier)" head={['Size', 'Ordered', 'Paid']} num={['Ordered', 'Paid']}>
          {sizes.map((s) => <tr key={s.size}><th scope="row">{s.size}</th><td className="num">{s.all}</td><td className="num">{s.paid}</td></tr>)}
        </DataTable>
      )}
      {message && <p role="status">{message}</p>}
      {rows.length > 0 && (
        <div className="admin-filterbar">
          <div className="editor-field filter-wide"><label htmlFor="merch-search">Search buyer, email or mobile</label><input id="merch-search" type="search" value={text} onChange={(e) => setText(e.target.value)} /></div>
          <div className="editor-field">
            <label htmlFor="merch-view">Show</label>
            <select id="merch-view" value={view} onChange={(e) => setView(e.target.value)}>{ORDER_VIEWS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
        </div>
      )}
      {rows.length ? (
        <DataTable caption={`Orders (${shown.length} of ${rows.length})`} head={['Buyer', 'Items', 'Total', 'Payment', 'Action']} num={['Total']}>
          {shown.map((o) => <Row key={o.id} o={o} admin={admin} run={run} busy={busy} />)}
        </DataTable>
      ) : <p>No orders yet.</p>}
    </>
  );
}

// /admin/merch/:id: one item's pre-orders, receipts and size totals (ADR 0017).
export default function AdminMerchPage() {
  const { id = '' } = useParams();
  const load = useCallback(() => merchItem(id).catch(() => null), [id]);
  const item = useLoaded(load);
  const title = item?.title || 'Merch';
  return (
    <>
      <PageHero compact eyebrow="Admin · Merch orders" title={title} intro="Orders, receipts and pieces per size." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{(admin) => <Orders id={id} title={title} admin={admin} />}</AdminGate>
        <p><Link className="btn" to={`/merch/${id}`}>View item page</Link></p>
      </div></section></main>
    </>
  );
}
