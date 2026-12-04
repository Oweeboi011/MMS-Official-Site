import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../components/Avatar';
import { AdminGate } from '../components/admin/RegistrationTable';
import PageHero from '../components/PageHero';
import type { FullRow } from '../data/memberDirectory';
import type { EventItem } from '../data/memberContributions';
import { useMemberDirectory } from '../services/useMemberDirectory';

const MEMBERS = { to: '/admin/members', label: 'Members' };

// One titled list, or a quiet "none" so every profile has the same sections.
function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="profile-section" aria-label={title}>
      <h2>{title} <span className="climb-muted">({count})</span></h2>
      {count ? <ul>{children}</ul> : <p className="climb-muted">None yet.</p>}
    </section>
  );
}

const Events = ({ items }: { items: EventItem[] }) => <>{items.map((e, i) => <li key={e.id + i}><Link to={e.to}>{e.title}</Link> · {e.date}{e.note && ` · ${e.note}`}</li>)}</>;

function Facts({ r }: { r: FullRow }) {
  const facts: [string, string][] = [['Email', r.email], ['Site role', r.role], ['Committee', r.committee], ['Club posts', r.posts.join('; ') || '—'],
    ['Stage', r.stage], ['Batch', r.batch], ['Experience', r.experience]];
  return (
    <div className="profile-head">
      <Avatar uid={r.uid} name={r.name} size="large" />
      <dl className="profile-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    </div>
  );
}

function Profile({ uid }: { uid: string }) {
  const { rows, error } = useMemberDirectory();
  if (error) return <p role="alert">Couldn’t load: {error}</p>;
  if (!rows) return <p role="status">Loading profile…</p>;
  const r = rows.find((x) => x.uid === uid);
  if (!r) return <p>No account with this id. <Link to="/admin/members">All members</Link></p>;
  return (
    <>
      <h2 className="profile-name">{r.name}</h2>
      <Facts r={r} />
      <div className="profile-grid">
        <Section title="Climbs joined" count={r.joined.length}>{r.joined.map((c, i) => <li key={c.id + i}>{c.climbId ? <Link to={`/admin/climbs/${c.climbId}`}>{c.title}</Link> : c.title}</li>)}</Section>
        <Section title="Climbs led" count={r.officerOn.length}>{r.officerOn.map((c, i) => <li key={c.climbId + i}><Link to={`/admin/climbs/${c.climbId}`}>{c.title}</Link>{c.date && ` · ${c.date}`} · {c.role}</li>)}</Section>
        <Section title="Training attended" count={r.trained.length}><Events items={r.trained} /></Section>
        <Section title="Talks given" count={r.speaker.length}><Events items={r.speaker} /></Section>
        <Section title="Going to" count={r.going.length}><Events items={r.going} /></Section>
      </div>
      <p className="climb-muted"><Link to="/admin/users">Manage accounts</Link> (role, committee, membership).</p>
    </>
  );
}

// Owner ask 2026-12-05: one member's profile, everything the directory knows about them (admins).
export default function AdminMemberProfilePage({ uid }: { uid: string }) {
  return (
    <>
      <PageHero compact crumb={MEMBERS} eyebrow="Admin · Members" title="Member profile" intro="Role, committee, batch, experience, climbs, training and talks." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{() => <Profile uid={uid} />}</AdminGate>
      </div></section></main>
    </>
  );
}
