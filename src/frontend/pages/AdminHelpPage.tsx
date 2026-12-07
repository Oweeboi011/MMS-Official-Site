import { Link } from 'react-router-dom';
import AccountGate from '../components/AccountGate';
import PageHero from '../components/PageHero';
import RichText from '../components/RichText';
import { adminHelpTopics } from '../data/adminHelp';
import { isOfficer } from '../data/contentRights';

// #173: the officers' manual, linked from /admin. Officers only: guests and visitors don't see internal how-tos.
export default function AdminHelpPage() {
  return (
    <>
      <PageHero compact crumb={{ to: '/admin', label: 'Admin' }} eyebrow="Admin" title="Officer guide" intro="Setting up a climb, running registrations, climb day, and site content." image="/images/page-surveys.webp" />
      <main>
        <section className="section page-section">
          <div className="shell register-shell legal-page">
            <AccountGate allow={isOfficer} what="the officer guide" who="admins and BOT, ExeCom and TCom members">{() => (
              <>
                {adminHelpTopics.map((t) => (
                  <section key={t.id} id={t.id}>
                    <h2>{t.title}</h2>
                    <ol>
                      {t.steps.map((s) => (typeof s === 'string'
                        ? <li key={s}><RichText text={s} /></li>
                        : <li key={s.text}><RichText text={s.text} /><ul>{s.details?.map((d) => <li key={d}><RichText text={d} /></li>)}</ul></li>))}
                    </ol>
                  </section>
                ))}
                <p><Link className="btn" to="/help">Member help →</Link></p>
              </>
            )}</AccountGate>
          </div>
        </section>
      </main>
    </>
  );
}
