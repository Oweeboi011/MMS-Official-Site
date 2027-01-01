import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import AddressSearchInput from '../components/AddressSearchInput';
import PageHero from '../components/PageHero';
import { buildSearchIndex } from '../data/searchIndex';
import { liveSearchDocs } from '../data/liveSearch';
import { prepare, searchDocs } from '../lib/search';
import { useAnnouncements, useClimbSchedule, useEntryBlocks } from '../services/useSiteData';

const countLabel = (shown: number, total: number) => {
  if (!total) return 'No results. Try another word.';
  if (shown < total) return `Showing the top ${shown} of ${total} results.`;
  return total === 1 ? '1 result' : `${total} results`;
};

const SUGGESTED = ['Open climbs', 'BMC', 'Membership', 'Pulag', 'SART'];
const SHOWN = 20;

function Suggestions({ lead }: { lead: string }) {
  return (
    <p className="search-count">{lead}{' '}
      {SUGGESTED.map((q, i) => <span key={q}>{i > 0 && ' · '}<Link to={`/search?q=${encodeURIComponent(q)}`} replace state={{ keepScroll: true }}>{q}</Link></span>)}
    </p>
  );
}

// L9: search every page in the browser; the query lives in ?q= so results can be shared.
export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') ?? '';
  const announcements = useAnnouncements();
  const { upcoming, completed } = useClimbSchedule(null, 'all');
  const blocksOf = useEntryBlocks();
  const pages = useMemo(() => buildSearchIndex(blocksOf), [blocksOf]);
  const index = useMemo(() => prepare([...pages, ...liveSearchDocs(announcements, [...upcoming, ...completed], pages)]), [pages, announcements, upcoming, completed]);
  const [all, setAll] = useState('');
  const { hits, total } = useMemo(() => searchDocs(index, query, all === query ? Infinity : SHOWN), [index, query, all]);

  return (
    <>
      <PageHero compact eyebrow="Search" title="Find a page" intro="Search climbs, courses, programs, news, and MMS terms." image="/images/page-surveys.webp" />
      <main>
        <section className="section">
          <div className="shell">
            <form role="search" className="search-form" onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="site-search">Search the site</label>
              <AddressSearchInput
                id="site-search"
                value={query}
                placeholder="e.g. BMC, Pulag, SART"
                // keepScroll: ScrollManager must not jump to the top on every keystroke.
                onChange={(text) => setParams(text ? { q: text } : {}, { replace: true, state: { keepScroll: true } })}
              />
            </form>
            {query && <p className="search-count" aria-live="polite">{countLabel(hits.length, total)}</p>}
            {!query && <Suggestions lead="Try:" />}
            {query && !total && <Suggestions lead="Or try:" />}
            <ul className="search-results">
              {hits.map(({ doc, snippet }) => (
                <li key={doc.path}>
                  <span className="search-section">{doc.section}</span>
                  <Link to={doc.path}>{doc.title}</Link>
                  <p>{snippet}</p>
                </li>
              ))}
            </ul>
            {hits.length < total && <button type="button" className="btn" onClick={() => setAll(query)}>Show all {total} results</button>}
          </div>
        </section>
      </main>
    </>
  );
}
