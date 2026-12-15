import { Link } from 'react-router-dom';
import { orderWindow, type MerchItem } from '../../data/merch';
import { peso } from '../../lib/peso';

export default function MerchCard({ m }: { m: MerchItem }) {
  return (
    <Link className="merch-card" to={`/merch/${m.id}`}>
      {m.photos[0] && <img src={m.photos[0]} alt="" loading="lazy" />}
      <strong>{m.title}</strong>
      <span>{peso(m.price)} · {orderWindow(m)}</span>
    </Link>
  );
}
