import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import CollectionEditor from '../CollectionEditor';
import type { siteCollections } from '../../data/siteSchemas';

type Spec = (typeof siteCollections)[number];

// Tabs for one family of collections; switching mid-save would drop the result, so they lock while busy.
export default function CollectionTabs({ specs, label, initialId }: { specs: Spec[]; label: string; initialId?: string }) {
  const [params] = useSearchParams(); // ?tab=inquiries: links from the dashboard open that collection
  const [active, setActive] = useState(() => specs.find((c) => c.id === params.get('tab')) ?? specs[0]);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <nav className="admin-tabs" aria-label={label}>
        {specs.map((c) => (
          <button key={c.id} type="button" className={`chip${c.id === active.id ? ' is-active' : ''}`} disabled={busy} onClick={() => setActive(c)}>{c.label}</button>
        ))}
      </nav>
      <h3 id={`editor-${active.id}`}>{active.label}</h3>
      <CollectionEditor key={active.id} spec={active} onBusyChange={setBusy} initialId={active.id === specs[0].id ? initialId : undefined} />
    </>
  );
}
