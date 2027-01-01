import { Link } from 'react-router-dom';
import { orderWindow, toMerch } from '../../data/merch';
import { peso } from '../../lib/peso';
import { loadMerch } from '../../services/publicData';
import { useLoaded } from '../../services/useSiteData';

// Merch made for this climb (e.g. its shirt), linked to the item's order page (ADR 0017).
export default function ClimbMerch({ climbId }: { climbId: string }) {
  const docs = useLoaded(loadMerch);
  const items = (docs ?? []).map((d) => toMerch(String(d.id), d)).filter((m) => m.climbId === climbId);
  if (!items.length) return null;
  return (
    <section className="section page-section no-print" aria-label="Merch for this climb">
      <p className="eyebrow">Merch</p>
      <ul className="climb-merch">
        {items.map((m) => (
          <li key={m.id}>
            <Link to={`/merch/${m.id}`}>{m.photos[0] && <img src={m.photos[0]} alt="" loading="lazy" />}<span><strong>{m.title}</strong><small>{peso(m.price)} · {orderWindow(m)}</small></span></Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
