import { Link } from 'react-router-dom';
import { canOrder, toMerch } from '../../data/merch';
import { loadMerch } from '../../services/publicData';
import { useLoaded } from '../../services/useSiteData';
import MerchCard from './MerchCard';

// Home "What's new": merch open for orders; nothing when none (ADR 0017).
export default function HomeMerch() {
  const docs = useLoaded(loadMerch);
  const items = (docs ?? []).map((d) => toMerch(String(d.id), d)).filter((m) => canOrder(m)).slice(0, 5); // one desktop row
  if (!items.length) return null;
  return (
    <section className="section" id="merch">
      <div className="shell">
        <div className="section-head">
          <div><div className="eyebrow" style={{ color: 'var(--red-ink)' }}>Merch</div><h2>Order now.</h2></div>
          <p>Climb shirts and club items. Pre-order, pay by GCash, claim on the climb.</p>
        </div>
        <div className="merch-grid">{items.map((m) => <MerchCard key={m.id} m={m} />)}</div>
        <div className="section-actions"><Link className="text-link" to="/activities/merch">All merch →</Link></div>
      </div>
    </section>
  );
}
