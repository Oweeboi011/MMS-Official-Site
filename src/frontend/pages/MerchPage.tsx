import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import AccountNudge from '../components/AccountNudge';
import OrderForm from '../components/merch/OrderForm';
import PageHero from '../components/PageHero';
import RichDoc from '../components/RichDoc';
import { pageTrail } from '../data/breadcrumbs';
import { canOrder, daysToOrder, orderWindow, toMerch, type MerchItem } from '../data/merch';
import { peso } from '../lib/peso';
import { merchLoader } from '../services/publicData';
import { useAccount } from '../services/useAccount';
import { useLoaded } from '../services/useSiteData';

const HERO = '/images/page-surveys.webp';
const MERCH_TRAIL = pageTrail('activities', 'merch');

function Order({ m }: { m: MerchItem }) {
  const auth = useAccount();
  if (!canOrder(m)) return <p className="climb-notice" role="note">Orders for this item are closed.</p>;
  const left = daysToOrder(m);
  const soon = left !== null && left <= 3 && <p className="dupe-tag" role="note">{left === 1 ? 'Last day to order.' : `Orders close in ${left} days.`}</p>;
  if (auth.status === 'signedIn') return <>{soon}<OrderForm item={m} account={auth.account} /></>;
  if (auth.status === 'loading') return null;
  return <div className="register-section">{soon}<p>Sign in or create a free account to order.</p><AccountNudge back={`/merch/${m.id}`} /></div>;
}

function Detail({ id }: { id: string }) {
  const load = useCallback(() => merchLoader(id), [id]);
  const doc = useLoaded(load);
  const m = doc ? toMerch(id, doc) : null;
  if (!m) {
    return (
      <>
        <PageHero trail={MERCH_TRAIL} eyebrow="Merch" title={doc === undefined ? 'Loading…' : 'Item not found'} intro="" image={HERO} />
        <main><section className="section"><div className="shell"><Link className="btn" to="/activities/merch">All merch</Link></div></section></main>
      </>
    );
  }
  return (
    <>
      <PageHero compact trail={MERCH_TRAIL} eyebrow="Merch" title={m.title} intro={`${peso(m.price)} each · ${orderWindow(m)}`} image={m.photos[0] || HERO} />
      <main><section className="section page-section"><div className="shell merch-layout">
        <div className="merch-photos">{m.photos.map((p) => <a key={p} href={p} target="_blank" rel="noopener noreferrer"><img src={p} alt={`${m.title} (opens full size)`} loading="lazy" /></a>)}</div>
        <div>
          {m.description && <RichDoc text={m.description} />}
          {m.climbId && <p><Link to={`/climbs/${m.climbId}`}>For this climb →</Link></p>}
          <Order m={m} />
        </div>
      </div></section></main>
    </>
  );
}

// /merch/:id (ADR 0017); the list is /activities/merch (components/merch/MerchList).
export default function MerchPage() {
  const { id = '' } = useParams();
  return <Detail id={id} />;
}
