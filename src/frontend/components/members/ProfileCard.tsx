import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import BadgedAvatar from './BadgedAvatar';
import { committeeRoles, kindSummary, roleBadge, roleSummary, type FullRow } from '../../data/memberDirectory';
import type { EventItem } from '../../data/memberContributions';
import { joinedLabel } from '../../data/users';

// One row, LinkedIn style: a small mark, then title, where, when.
interface Entry { key: string; mark: string; title: ReactNode; detail?: ReactNode; when?: string }
interface List { id: string; title: string; lead?: string; entries: Entry[]; show: number }

function Row({ e }: { e: Entry }) {
  return (
    <li className="li-row">
      <span className="li-mark" aria-hidden="true">{e.mark}</span>
      <div><strong>{e.title}</strong>{e.detail && <span>{e.detail}</span>}{e.when && <span className="climb-muted">{e.when}</span>}</div>
    </li>
  );
}

// A section with its first few rows; "Show all" swaps the profile body for the whole list (no scrolling).
function Section({ list, onAll }: { list: List; onAll: () => void }) {
  return (
    <section className="li-section" aria-label={list.title}>
      <h3>{list.title} <span className="climb-muted">{list.entries.length}</span></h3>
      {list.lead && <p className="profile-lead">{list.lead}</p>}
      {list.entries.length ? <ul>{list.entries.slice(0, list.show).map((e) => <Row key={e.key} e={e} />)}</ul> : <p className="climb-muted">None yet.</p>}
      {list.entries.length > list.show && <button type="button" className="link-button" onClick={onAll}>Show all {list.entries.length} →</button>}
    </section>
  );
}

const known = (v: string) => Boolean(v) && v !== '—';
const dated = (c: { kind: string; date: string }) => [c.kind, c.date].filter(Boolean).join(' · ');
const initialsOf = (s: string) => s.replace(/[^A-Za-z ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '•';
const events = (items: EventItem[], kind: string): Entry[] =>
  items.map((e, i) => ({ key: e.id + i, mark: kind, title: <Link to={e.to}>{e.title}</Link>, detail: e.note, when: e.date }));

function lists(r: FullRow, climbLink: (id: string) => string): [List[], List[]] {
  const roles: Entry[] = committeeRoles(r).map((x, i) => ({
    key: `${x.org}${x.title}${x.term}${i}`, mark: initialsOf(x.org), title: x.title, detail: x.org,
    when: [x.term, x.current ? 'Current' : ''].filter(Boolean).join(' · '),
  }));
  const led: Entry[] = r.officerOn.map((c, i) => ({ key: c.climbId + i, mark: '▲', title: c.role || 'Officer', detail: <Link to={climbLink(c.climbId)}>{c.title}</Link>, when: dated(c) }));
  const joined: Entry[] = r.joined.map((c, i) => ({ key: c.id + i, mark: '▲', title: c.climbId ? <Link to={climbLink(c.climbId)}>{c.title}</Link> : c.title, when: dated(c) }));
  return [
    [{ id: 'roles', title: 'Experience', entries: roles, show: 3 }, { id: 'led', title: 'Climbs led', lead: [kindSummary(r.officerOn), roleSummary(r.officerOn)].filter(Boolean).join(' · '), entries: led, show: 3 }],
    [{ id: 'joined', title: 'Climbs joined', lead: kindSummary(r.joined), entries: joined, show: 3 }, ...(r.remaining.length ? [{ id: 'remaining', title: 'Trainings left', lead: 'Required BMCM sessions not attended yet', entries: events(r.remaining, '○'), show: 3 }] : []), { id: 'trained', title: 'Training', entries: events(r.trained, '✓'), show: 2 }, ...(r.outreach.length ? [{ id: 'outreach', title: 'Outreach', entries: events(r.outreach, '♥'), show: 2 }] : []), ...(r.served.length ? [{ id: 'served', title: 'Event teams', entries: events(r.served, '✚'), show: 2 }] : []), { id: 'talks', title: 'Talks', entries: events(r.speaker, '★'), show: 2 }],
  ];
}

const headlineOf = (r: FullRow) => {
  const top = committeeRoles(r).find((x) => x.current && x.title !== 'Member');
  if (!top) return r.stage;
  return [top.title, top.org, top.term].filter(Boolean).join(' · ');
};

// A member's profile, like a LinkedIn card: photo, name, headline, then experience and activity.
export default function ProfileCard({ r, admin }: { r: FullRow; admin: boolean }) {
  const [open, setOpen] = useState('');
  const climbLink = (id: string) => (admin ? `/admin/climbs/${id}` : `/climbs/${id}`);
  const headline = headlineOf(r);
  const meta = [known(r.batch) ? `Batch ${r.batch}` : '', r.memberNo ? `No. ${r.memberNo}` : '', r.committee, r.experience].filter(known).join(' · ');
  const stats = `${r.joined.length} climbs joined · ${r.officerOn.length} led · ${r.trained.length} training · ${r.speaker.length} talks`;
  const facts: [string, string][] = [...(admin ? [['Email', r.email] as [string, string]] : []), ['Site role', r.role], ['On the site since', r.since ? joinedLabel(r.since) : '']];
  const [main, side] = lists(r, climbLink);
  const full = [...main, ...side].find((l) => l.id === open);
  return (
    <article className="profile-card" aria-label={`${r.name}'s profile`}>
      <header className="profile-id">
        <BadgedAvatar uid={r.uid} name={r.name} size="large" badge={roleBadge(r)} />
        <div>
          <h2>{r.name}</h2>
          {known(headline) && <p className="profile-headline">{headline}</p>}
          {meta && <p className="profile-sub">{meta}</p>}
          <p className="profile-stats">{stats}</p>
          <dl className="profile-facts">{facts.filter(([, v]) => known(v)).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        </div>
      </header>
      {full ? (
        <section className="profile-full" aria-label={full.title}>
          <h3><button type="button" className="link-button" onClick={() => setOpen('')}>← Profile</button> {full.title} <span className="climb-muted">{full.entries.length}</span></h3>
          {full.lead && <p className="profile-lead">{full.lead}</p>}
          <ul>{full.entries.map((e) => <Row key={e.key} e={e} />)}</ul>
        </section>
      ) : (
        <div className="profile-cols">
          <div>{main.map((l) => <Section key={l.id} list={l} onAll={() => setOpen(l.id)} />)}</div>
          <div>{side.map((l) => <Section key={l.id} list={l} onAll={() => setOpen(l.id)} />)}</div>
        </div>
      )}
      {admin && <p className="climb-muted profile-foot"><Link to={`/admin/users?open=${encodeURIComponent(r.uid)}`}>Edit account</Link> (role, committee, membership).</p>}
    </article>
  );
}
