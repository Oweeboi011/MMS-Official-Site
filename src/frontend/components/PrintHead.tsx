import { SITE_ORIGIN } from '../lib/siteUrl';

// The page's banner doesn't print: its title, dates, place and link do.
export default function PrintHead({ title, dates, place, path }: { title: string; dates?: string; place?: string; path: string }) {
  return <p className="print-only" aria-hidden="true"><strong>{title}</strong><br />{[dates, place, `${SITE_ORIGIN}${path}`].filter(Boolean).join(' · ')}</p>;
}
