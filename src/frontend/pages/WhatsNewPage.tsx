import { useEffect, useState } from 'react';
import AccountTabs from '../components/AccountTabs';
import PageHero from '../components/PageHero';
import RichText from '../components/RichText';
import SignInForm from '../components/SignInForm';
import { lastSeen, markSeen, noteBlocks, searchNotes, type ReleaseNote } from '../data/releaseNotes';
import { publishedNotes } from '../services/releaseNotes';
import { useAccount } from '../services/useAccount';

const day = (ms: number) => (ms ? new Date(ms).toLocaleDateString('en-PH', { dateStyle: 'medium', timeZone: 'Asia/Manila' }) : '');

const OPEN = 3; // newest notes shown open; older ones fold

function Note({ n, fresh }: { n: ReleaseNote; fresh: boolean }) {
  return (
    <article className="release-note">
      <h2>{n.title}{fresh && <span className="dupe-tag"> · New</span>}</h2>
      <p className="climb-muted">{day(n.publishedAt)}</p>
      {noteBlocks(n.body).map((b, i) => (b.list
        ? <ul key={i /* note text order */}>{b.items.map((t) => <li key={t}><RichText text={t} /></li>)}</ul>
        : <p key={i /* note text order */}><RichText text={b.text} /></p>))}
    </article>
  );
}

function Notes() {
  const [notes, setNotes] = useState<ReleaseNote[] | null>(null);
  const [seen] = useState(lastSeen);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  useEffect(() => {
    publishedNotes().then((n) => { setNotes(n); if (n[0]) markSeen(n[0]); }, (e: Error) => setError(e.message));
  }, []);
  if (error) return <p role="alert">Couldn’t load: {error}</p>;
  if (!notes) return <p role="status">Loading…</p>;
  if (!notes.length) return <p>No updates yet.</p>;
  const shown = searchNotes(notes, text);
  const fresh = (n: ReleaseNote) => seen > 0 && n.publishedAt > seen;
  const top = text ? shown : shown.slice(0, OPEN);
  const older = text ? [] : shown.slice(OPEN);
  return (
    <>
      <div className="editor-field"><label htmlFor="notes-search">Search updates</label><input id="notes-search" type="search" value={text} onChange={(e) => setText(e.target.value)} /></div>
      {shown.length === 0 && <p>No updates match.</p>}
      {top.map((n) => <Note key={n.id} n={n} fresh={fresh(n)} />)}
      {older.length > 0 && <details><summary>Older updates ({older.length})</summary>{older.map((n) => <Note key={n.id} n={n} fresh={fresh(n)} />)}</details>}
    </>
  );
}

// #147: what changed on the site, for signed-in members (rules).
export default function WhatsNewPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') body = <Notes />;
  else if (state.status !== 'loading') body = <><p>Sign in to see what’s new.</p><SignInForm /></>;
  return (
    <>
      <PageHero compact eyebrow="Account" title="What’s new" intro="Updates to the site and Open Climbs." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell register-shell legal-page"><AccountTabs />{body}</div></section></main>
    </>
  );
}
