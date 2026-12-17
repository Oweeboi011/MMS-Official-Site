import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import BadgedAvatar from './BadgedAvatar';
import { committeeRoles, roleBadge, roleSummary, type FullRow } from '../../data/memberDirectory';
import type { EventItem } from '../../data/memberContributions';
import { joinedLabel } from '../../data/users';

const PREVIEW = 3; // items per list before "See all"; keeps the profile on one screen, no scrolling
interface List { id: string; title: string; lead?: string; items: ReactNode[] }

// One titled list, first few items, or a quiet "none" so every profile has the same sections.
function Section({ list, onAll }: { list: List; onAll: () => void }) {
  const more = list.items.length - PREVIEW;
  return (
    <section className="profile-section" aria-label={list.title}>
      <h3>{list.title} <span className="climb-muted">({list.items.length})</span></h3>
      {list.lead && <p className="profile-lead">{list.lead}</p>}
      {list.items.length ? <ul>{list.items.slice(0, PREVIEW)}</ul> : <p className="climb-muted">None yet.</p>}
      {more > 0 && <button type="button" className="link-button" onClick={onAll}>See all {list.items.length}</button>}
    </section>
  );
}

const events = (items: EventItem[]) => items.map((e, i) => <li key={e.id + i}><Link to={e.to}>{e.title}</Link> · {e.date}{e.note && ` · ${e.note}`}</li>);
const known = (v: string) => Boolean(v) && v !== '—';

function lists(r: FullRow, climbLink: (id: string) => string): List[] {
  return [
    { id: 'posts', title: 'Committees and roles', items: committeeRoles(r).map((p) => <li key={p}>{p}</li>) },
    { id: 'led', title: 'Climbs led', lead: roleSummary(r.officerOn), items: r.officerOn.map((c, i) => <li key={c.climbId + i}><Link to={climbLink(c.climbId)}>{c.title}</Link>{c.date && ` · ${c.date}`}{c.role && <> · <strong>{c.role}</strong></>}</li>) },
    { id: 'joined', title: 'Climbs joined', items: r.joined.map((c, i) => <li key={c.id + i}>{c.climbId ? <Link to={climbLink(c.climbId)}>{c.title}</Link> : c.title}{c.date && ` · ${c.date}`}</li>) },
    { id: 'trained', title: 'Training attended', items: events(r.trained) },
    { id: 'talks', title: 'Talks given', items: events(r.speaker) },
  ];
}

// A member's profile, social-card style: big photo beside name, who they are and counts, then their history.
export default function ProfileCard({ r, admin }: { r: FullRow; admin: boolean }) {
  const [open, setOpen] = useState('');
  const climbLink = (id: string) => (admin ? `/admin/climbs/${id}` : `/climbs/${id}`);
  const sub = [r.stage, known(r.batch) ? `Batch ${r.batch}` : '', r.committee].filter(known).join(' · ');
  const stats: [string, number][] = [['Climbs joined', r.joined.length], ['Climbs led', r.officerOn.length], ['Training', r.trained.length], ['Talks', r.speaker.length]];
  const facts: [string, string][] = [
    ...(admin ? [['Email', r.email] as [string, string]] : []),
    ['Current committee', r.committee], ['Experience', r.experience], ['Site role', r.role], ['On the site since', r.since ? joinedLabel(r.since) : ''],
  ];
  const all = lists(r, climbLink);
  const full = all.find((l) => l.id === open);
  return (
    <article className="profile-card" aria-label={`${r.name}'s profile`}>
      <header className="profile-id">
        <BadgedAvatar uid={r.uid} name={r.name} size="large" badge={roleBadge(r)} />
        <div>
          <h2>{r.name}</h2>
          {sub && <p className="profile-sub">{sub}</p>}
          <ul className="profile-stats">{stats.map(([k, v]) => <li key={k}><strong>{v}</strong><span>{k}</span></li>)}</ul>
          <dl className="profile-facts">{facts.filter(([, v]) => known(v)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </header>
      {full ? (
        <section className="profile-full" aria-label={full.title}>
          <h3><button type="button" className="link-button" onClick={() => setOpen('')}>← Profile</button> {full.title} <span className="climb-muted">({full.items.length})</span></h3>
          {full.lead && <p className="profile-lead">{full.lead}</p>}
          <ul>{full.items}</ul>
        </section>
      ) : <div className="profile-grid">{all.map((l) => <Section key={l.id} list={l} onAll={() => setOpen(l.id)} />)}</div>}
      {admin && <p className="climb-muted profile-foot"><Link to="/admin/users">Manage accounts</Link> (role, committee, membership).</p>}
    </article>
  );
}
