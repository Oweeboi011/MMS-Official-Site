import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import BadgedAvatar from './BadgedAvatar';
import Modal from '../Modal';
import { kindSummary, roleBadge, roleSummary } from '../../data/memberDirectory';
import { batchOf, committeeHeads, groupRoles, isFounder, leadershipPosts, ORG_ABOUT, postsOf, type RoleItem } from '../../data/memberContributions';
import { officerClimbs, type OfficerClimb } from '../../data/officerProfile';
import type { Doc } from '../../lib/firestoreRest';
import { readSignedInHint, subscribeSignedInHint } from '../../lib/signedInHint';
import { loadClimbLog, loadCommittees, loadOfficers } from '../../services/publicData';
import { loadProfileFacts, type ProfileFacts } from '../../services/profileFacts';

// Where the card was opened from: "Team Leader on Mt. Pulag · Nov 20–22", "Trainee", "Treasurer".
export interface ProfileContext { role: string; title?: string; dates?: string; climbId?: string }
interface About { roles: RoleItem[]; climbs: OfficerClimb[]; batch: string; about: Record<string, string> }
const FOUNDER: RoleItem = { org: 'MMS', title: 'Founding member', term: '1994', current: false };

const SHOW = 4;
const when = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');

function Roles({ roles, about }: { roles: RoleItem[]; about: Record<string, string> }) {
  const orgs = [...new Set(roles.map((r) => r.org))].filter((o) => about[o]);
  return (
    <section className="li-section" aria-label="Roles in MMS">
      <h3>Roles in MMS <span className="climb-muted">{roles.length}</span></h3>
      {roles.length ? (
        <ul>{roles.map((r, i) => (
          <li className="li-row" key={`${r.org}${r.title}${r.term}${i}`}>
            <span className="li-mark" aria-hidden="true">{r.org.slice(0, 2).toUpperCase()}</span>
            <div><strong>{r.title}</strong><span>{r.org}</span><span className="climb-muted">{when(r.term, r.current ? 'Current' : '')}</span></div>
          </li>
        ))}</ul>
      ) : <p className="climb-muted">No committee or office listed on the Leadership page.</p>}
      {orgs.map((o) => <p key={o} className="profile-org"><strong>{o}:</strong> {about[o]}</p>)}
    </section>
  );
}

function Climbs({ climbs, onClose }: { climbs: OfficerClimb[]; onClose: () => void }) {
  const [all, setAll] = useState(false);
  const lead = [kindSummary(climbs), roleSummary(climbs)].filter(Boolean).join(' · ');
  return (
    <section className="li-section" aria-label="Climbs as an officer">
      <h3>Climbs as an officer <span className="climb-muted">{climbs.length}</span></h3>
      {lead && <p className="profile-lead">{lead}</p>}
      {climbs.length ? (
        <ul className="li-two">{(all ? climbs : climbs.slice(0, SHOW)).map((c) => (
          <li className="li-row" key={c.id}>
            <span className="li-mark" aria-hidden="true">▲</span>
            <div><strong>{c.role}</strong><Link to={`/climbs/${c.id}`} onClick={onClose}>{c.title}</Link><span className="climb-muted">{when(c.kind, c.dates)}</span></div>
          </li>
        ))}</ul>
      ) : <p className="climb-muted">None listed on this site yet.</p>}
      {climbs.length > SHOW && <button type="button" className="link-button" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${climbs.length} →`}</button>}
    </section>
  );
}

const FOUNDED = 'Founded MMS at the summit of Mt. Makiling in March 1994.';
const NO_FACTS: ProfileFacts = { groups: [], batch: null };
function aboutOf(docs: Doc[] | null | undefined, climbs: Doc[] | null | undefined, committees: Doc[] | null | undefined, facts: ProfileFacts, uid: string, name: string): About {
  const posts = leadershipPosts(docs);
  const heads = committeeHeads(committees, uid, name);
  const founder = isFounder(name);
  const roles = [...postsOf(posts, uid, name), ...heads.map((h) => h.role)];
  return {
    roles: [...roles, ...groupRoles(facts.groups, roles), ...(founder ? [FOUNDER] : [])],
    climbs: officerClimbs(name, climbs ?? [], '', new Date(), uid),
    batch: facts.batch ? String(facts.batch) : batchOf(posts, uid, name).replace(/^batch\s*/i, ''),
    about: { ...ORG_ABOUT, ...Object.fromEntries(heads.filter((h) => h.about).map((h) => [h.role.org, h.about])), ...(founder ? { MMS: FOUNDED } : {}) },
  };
}

// Leadership, Committees and the climb log (public), plus the account's committees and batch when signed in.
// Signed in: committees and batch from the account too (getProfileFacts); a failure just leaves them out.
function useAbout(uid: string, name: string, signedIn: boolean): About | null {
  const [about, setAbout] = useState<About | null>(null);
  useEffect(() => {
    let live = true;
    const facts = signedIn && uid ? loadProfileFacts(uid).catch(() => NO_FACTS) : Promise.resolve(NO_FACTS);
    Promise.all([loadOfficers(), loadClimbLog(), loadCommittees(), facts]).then(
      ([docs, climbs, committees, f]) => { if (live) setAbout(aboutOf(docs, climbs, committees, f, uid, name)); },
      () => { if (live) setAbout(aboutOf(null, null, null, NO_FACTS, uid, name)); },
    );
    return () => { live = false; };
  }, [uid, name, signedIn]);
  return about;
}

// The header's lines: top current role, where it was opened from (unless it only repeats a role), batch, counts.
const countLine = (about: About) => when(`${about.roles.length} MMS ${about.roles.length === 1 ? 'role' : 'roles'}`, about.climbs.length ? `${about.climbs.length} climbs as an officer` : '');
// Where it was opened from, unless it only repeats a role shown above ("President · Executive Committee").
const contextLine = (roles: RoleItem[], here?: ProfileContext) =>
  (here && !roles.some((r) => r.title.toLowerCase().includes(here.role.toLowerCase())) ? when(here.role, here.title, here.dates) : '');

// The header's lines: top current role, where it was opened from, batch, counts.
function headerLines(about: About | null, here?: ProfileContext): string[] {
  const roles = about?.roles ?? [];
  const top = roles.find((r) => r.current) ?? roles[0]; // e.g. a founder with no current post
  return [top ? when(top.title, top.org, top.term) : '', contextLine(roles, here), about?.batch ? `Batch ${about.batch}` : '', about ? countLine(about) : ''];
}

function Header({ uid, name, here, about }: { uid: string; name: string; here?: ProfileContext; about: About | null }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const roles = about?.roles ?? [];
  const current = roles.filter((r) => r.current);
  const badge = roleBadge({ committee: [...new Set(current.map((r) => r.org))].join(', ') || '—', roles });
  const [headline, context, batch, stats] = headerLines(about, here);
  return (
    <header className="profile-id">
      <BadgedAvatar uid={uid} name={name} size="large" badge={badge} photo={Boolean(uid)} />
      <div>
        <h2>{name}</h2>
        {headline && <p className="profile-headline">{headline}</p>}
        {context && <p className="profile-sub">{context}</p>}
        {batch && <p className="profile-sub">{batch}</p>}
        {stats && <p className="profile-stats">{stats}</p>}
        {!signedIn && uid && <p className="climb-muted">Sign in to see their photo.</p>}
      </div>
    </header>
  );
}

// A person's public profile (photo for signed-in visitors only): MMS roles with what each body does, and climbs they served on.
export default function PublicProfile({ uid, name, here, onClose }: { uid: string; name: string; here?: ProfileContext; onClose: () => void }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const about = useAbout(uid, name, signedIn);
  // A portal: opened from inside a card, the card's styles would otherwise reach into the pop-up.
  return createPortal(
    <Modal title={`${name}'s profile`} cover wide onClose={onClose}>
      <article className="profile-card" aria-label={`${name}'s profile`}>
        <Header uid={uid} name={name} here={here} about={about} />
        {about ? (
          <div className="profile-one">
            <Roles roles={about.roles} about={about.about} />
            <Climbs climbs={about.climbs} onClose={onClose} />
          </div>
        ) : <p role="status" className="climb-muted profile-foot">Loading…</p>}
      </article>
    </Modal>,
    document.body,
  );
}
