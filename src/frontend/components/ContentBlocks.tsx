import PersonFace from './PersonFace';
import Initials from './Initials';
import { Link } from 'react-router-dom';
import { Suspense, lazy, useState } from 'react';
import GlossaryText from './GlossaryText';

import type { ContentBlock } from '../data/subpages';
import type { CalendarEvent } from '../lib/monthGrid';
import { withoutLinkedRecords } from '../data/entryBlocks';
import { useCalendarEvents } from '../services/useSiteData';

const ProfileButton = lazy(() => import('./members/ProfileButton'));
const Avatar = lazy(() => import('./Avatar'));
const ActivityCalendar = lazy(() => import('./ActivityCalendar'));

const RichDoc = lazy(() => import('./RichDoc')); // only pages with officer rich text load it

interface Props {
  blocks: ContentBlock[];
}

function Head({ eyebrow, title, intro, updated }: { eyebrow?: string; title?: string; intro?: string; updated?: string }) {
  if (!eyebrow && !title) return updated ? <p className="climb-muted">{updated}</p> : null;
  return (
    <div className="section-head">
      <div>
        {eyebrow && <div className="eyebrow" style={{ color: 'var(--red-ink)' }}>{eyebrow}</div>}
        {title && <h2>{title}</h2>}
        {updated && <small className="climb-muted">{updated}</small>}
      </div>
      {intro && <p>{intro}</p>}
    </div>
  );
}

const headLabel = ({ title, eyebrow }: { title?: string; eyebrow?: string }) => title ?? eyebrow ?? 'Table';

function Table({ columns, rows, pageSize, links, label }: { columns: string[]; rows: string[][]; pageSize?: number; links?: string[]; label: string }) {
  // Page is tied to the rows it was picked for, so a new table (e.g. after navigating) starts at page 1.
  const [state, setState] = useState({ rows, page: 0 });
  const page = state.rows === rows ? state.page : 0;
  const setPage = (p: number) => setState({ rows, page: p });
  const size = pageSize && pageSize > 0 ? pageSize : Math.max(rows.length, 1);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const shown = rows.slice(page * size, (page + 1) * size);
  return (
    <>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must be keyboard focusable */}
      <div className="table-wrap" role="region" aria-label={label} tabIndex={0}>
        <table className="data-table">
          <thead><tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>
            {shown.map((row, r) => {
              const to = links?.[page * size + r];
              return <tr key={row.join('|')}>{row.map((cell, i) => <td key={i} className={cell.length > 40 ? 'cell-long' : undefined}>{to && i === 1 ? <Link to={to}>{cell}</Link> : <GlossaryText text={cell} />}</td>)}</tr>;
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <nav className="pager" aria-label="Table pages">
          <span aria-live="polite">{page * size + 1}–{Math.min((page + 1) * size, rows.length)} of {rows.length}</span>
          <div>
            <button type="button" onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="Previous page">‹</button>
            {Array.from({ length: pages }, (_, i) => (
              <button type="button" key={i} onClick={() => setPage(i)} aria-current={i === page ? 'true' : undefined}>{i + 1}</button>
            ))}
            <button type="button" onClick={() => setPage(page + 1)} disabled={page === pages - 1} aria-label="Next page">›</button>
          </div>
        </nav>
      )}
    </>
  );
}

// Calendar events and the Open Climbs schedule together.
function CalendarBlock({ events }: { events: CalendarEvent[] }) {
  const allEvents = withoutLinkedRecords(useCalendarEvents(events));
  return <Suspense fallback={<p role="status">Loading calendar…</p>}><ActivityCalendar events={allEvents} /></Suspense>;
}

function Block({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case 'calendar':
      return <CalendarBlock events={block.events} />;
    case 'text':
      return (
        <div className="prose">
          {block.paragraphs.map((p) => <p key={p}><GlossaryText text={p} /></p>)}
        </div>
      );
    case 'stats':
      return (
        <div className="stats">
          {block.items.map((s) => <div className="stat" key={s.label}><strong><GlossaryText text={s.value} /></strong><span>{s.label}</span></div>)}
        </div>
      );
    case 'cards':
      return (
        <div className="section-grid">
          {block.items.map((item) => (
            <article className="program-card" key={item.title}>
              {item.tag && <span className="program-tag">{item.tag}</span>}
              <h3>{item.title}</h3>
              {item.meta && <span className="card-meta">{item.meta}</span>}
              {item.person && (
                <span className="card-meta card-person">
                  <Suspense fallback={<Initials id={item.person.uid ?? ''} name={item.person.name} />}>
                    <Avatar uid={item.person.uid ?? ''} name={item.person.name} photo={Boolean(item.person.uid)} />
                  </Suspense>
                  <span>{item.person.role}: <Suspense fallback={<strong>{item.person.name}</strong>}><ProfileButton uid={item.person.uid ?? ''} name={item.person.name} here={{ role: item.person.role, title: item.title }} /></Suspense></span>
                </span>
              )}
              <p><GlossaryText text={item.description} /></p>
              {item.href && (
                <a className="card-link" href={item.href} target="_blank" rel="noopener noreferrer" aria-label={`${item.linkLabel ?? 'Open'}: ${item.title} (opens in new tab)`}>
                  {item.linkLabel ?? 'Open'} <span aria-hidden="true">↗</span>
                </a>
              )}
            </article>
          ))}
        </div>
      );
    case 'steps':
      return (
        <ol className="steps">
          {block.items.map((item, i) => (
            <li className="step" key={item.title}>
              <span className="step-num">{String(i + 1).padStart(2, '0')}</span>
              <h3>{item.title}</h3>
              <p><GlossaryText text={item.description} /></p>
            </li>
          ))}
        </ol>
      );
    case 'table':
      return <Table columns={block.columns} rows={block.rows} pageSize={block.pageSize} links={block.links} label={headLabel(block)} />;
    case 'timeline':
      return (
        <ol className="timeline">
          {block.items.map((item) => (
            <li key={item.year + item.title}>
              <span className="timeline-year">{item.year}</span>
              <div><h3>{item.title}</h3><p><GlossaryText text={item.description} /></p></div>
            </li>
          ))}
        </ol>
      );
    case 'people':
      return (
        <div className="officers people">
          {block.items.map((p) => (
            <div className="officer" key={p.role + p.name + (p.note ?? '')}>
              <PersonFace photo={p.photo} uid={p.uid} name={p.name} />
              <span>{p.role}</span>
              <Suspense fallback={<span className="profile-button"><strong>{p.name}</strong>{p.batch && <span className="profile-button-summary"><small>Batch {p.batch}</small></span>}</span>}><ProfileButton uid={p.uid ?? ''} name={p.name} here={{ role: p.role, title: block.eyebrow }} publishedBatch={p.batch} /></Suspense>
              {p.note && <small><GlossaryText text={p.note} /></small>}
            </div>
          ))}
        </div>
      );
    case 'quotes':
      return (
        <div className="section-grid">
          {block.items.map((q) => (
            <figure className="quote" key={q.name}>
              <blockquote>“<GlossaryText text={q.quote} />”</blockquote>
              <figcaption><strong>{q.name}</strong><span>{q.meta}</span></figcaption>
            </figure>
          ))}
        </div>
      );
    case 'rich':
      return <Suspense fallback={<p>{block.text}</p>}><RichDoc text={block.text} /></Suspense>;
    case 'checklist':
      return (
        <div className="checklist">
          <ul>{block.items.map((item) => <li key={item}><GlossaryText text={item} /></li>)}</ul>
        </div>
      );
  }
}

// Renders a subpage's sample content (see src/frontend/data/subpages.ts).
export default function ContentBlocks({ blocks }: Props) {
  return (
    <>
      {blocks.filter((b) => !('items' in b) || b.items.length > 0).map((block, i) => (
        <section className="section page-section" key={i}>
          <div className="shell">
            {block.collapse
              ? <details className="block-collapse"><summary>{block.eyebrow && <span className="eyebrow">{block.eyebrow}</span>}<h2>{block.title}</h2></summary><Head intro={block.intro} updated={block.updated} /><Block block={block} /></details>
              : <><Head eyebrow={block.eyebrow} title={block.title} intro={block.intro} updated={block.updated} /><Block block={block} /></>}
          </div>
        </section>
      ))}
    </>
  );
}
