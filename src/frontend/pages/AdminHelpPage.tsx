import { useState } from 'react';
import { Link } from 'react-router-dom';
import AccountGate from '../components/AccountGate';
import PageHero from '../components/PageHero';
import RichText from '../components/RichText';
import { adminHelpTopics } from '../data/adminHelp';
import { searchTopics, type HelpTopic } from '../data/helpGuide';
import { isOfficer } from '../data/contentRights';

function Topic({ t }: { t: HelpTopic }) {
  return (
    <section id={t.id}>
      <h2>{t.title}</h2>
      <ol>
        {t.steps.map((s) => (typeof s === 'string'
          ? <li key={s}><RichText text={s} /></li>
          : <li key={s.text}><RichText text={s.text} /><ul>{s.details?.map((d) => <li key={d}><RichText text={d} /></li>)}</ul></li>))}
      </ol>
    </section>
  );
}

function Guide() {
  const [text, setText] = useState('');
  const shown = searchTopics(adminHelpTopics, text);
  return (
    <>
      <div className="editor-field"><label htmlFor="guide-search">Search the guide</label><input id="guide-search" type="search" value={text} onChange={(e) => setText(e.target.value)} /></div>
      {!text && <nav aria-label="Guide topics" className="admin-tabs">{adminHelpTopics.map((t) => <a key={t.id} className="chip" href={`#${t.id}`}>{t.title}</a>)}</nav>}
      {shown.length ? shown.map((t) => <Topic key={t.id} t={t} />) : <p>Nothing in the guide matches “{text}”.</p>}
      <p><Link className="btn" to="/help">Member help →</Link></p>
    </>
  );
}

// #173: the officers' manual, linked from /admin. Officers only: guests and visitors don't see internal how-tos.
export default function AdminHelpPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Officer guide" intro="Setting up a climb, running registrations, climb day, and site content." image="/images/page-surveys.webp" />
      <main>
        <section className="section page-section">
          <div className="shell register-shell legal-page">
            <AccountGate allow={isOfficer} what="the officer guide" who="admins and BOT, ExeCom and TCom members">{() => <Guide />}</AccountGate>
          </div>
        </section>
      </main>
    </>
  );
}
