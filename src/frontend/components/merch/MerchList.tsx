import { canOrder, toMerch } from '../../data/merch';
import { loadMerch } from '../../services/publicData';
import { useLoaded } from '../../services/useSiteData';
import MerchCard from './MerchCard';

// /activities/merch body: items on sale, open ones first (ADR 0017).
export default function MerchList() {
  const docs = useLoaded(loadMerch);
  const items = (docs ?? []).map((d) => toMerch(String(d.id), d)).sort((a, b) => Number(canOrder(b)) - Number(canOrder(a)));
  return (
    <section className="section page-section"><div className="shell">
      <p className="climb-muted">Pre-order here, pay by GCash, claim on the climb or at a meet-up.</p>
      {docs === undefined && <p role="status">Loading merch…</p>}
      {docs !== undefined && !items.length && <p>No merch on sale right now. Check back before the next climb.</p>}
      <div className="merch-grid">{items.map((m) => <MerchCard key={m.id} m={m} />)}</div>
    </div></section>
  );
}

