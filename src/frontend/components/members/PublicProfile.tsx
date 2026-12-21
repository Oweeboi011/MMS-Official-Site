import { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import BadgedAvatar from './BadgedAvatar';
import Modal from '../Modal';
import { kindSummary, roleBadge, roleSummary } from '../../data/memberDirectory';
import { committeeHeads, groupRoles, isFounder, leadershipPosts, ORG_ABOUT, postsOf, type RoleItem } from '../../data/memberContributions';
import { officerClimbs, type OfficerClimb } from '../../data/officerProfile';
import type { Doc } from '../../lib/firestoreRest';
import { readSignedInHint, subscribeSignedInHint } from '../../lib/signedInHint';
import { loadClimbLog, loadCommittees, loadOfficers } from '../../services/publicData';
import { loadProfileFacts, type ProfileFacts } from '../../services/profileFacts';
import { loadProfileClimbs, type ProfileClimb } from '../../services/profileClimbs';

// Where the card was opened from: "Team Leader on Mt. Pulag · Nov 20–22", "Trainee", "Treasurer".
export interface ProfileContext { role: string; title?: string; dates?: string; climbId?: string }
interface About { roles: RoleItem[]; climbs: OfficerClimb[]; batch: string; about: Record<string, string> }
interface AboutResult { about: About; accountError: boolean; rolesError: boolean; climbsError: boolean }
const FOUNDER: RoleItem = { org: 'MMS', title: 'Founding member', term: '1994', current: false };

const SHOW = 4;
const when = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(' · ');
const roleStatus = (role: RoleItem) => {
  if (role.current) return 'Current';
  return role.title === 'Founding member' ? '' : 'Past';
};

function Roles({ roles, about, incomplete }: { roles: RoleItem[]; about: Record<string, string>; incomplete: boolean }) {
  const orgs = [...new Set(roles.map((r) => r.org))].filter((o) => about[o]);
  return (
    <section className="li-section" aria-label="Roles in MMS">
      <h3>Roles in MMS <span className="climb-muted">{roles.length}</span></h3>
      {roles.length ? (
        <ul>{roles.map((r, i) => (
          <li className="li-row" key={`${r.org}${r.title}${r.term}${i}`}>
            <span className="li-mark" aria-hidden="true">{r.org.slice(0, 2).toUpperCase()}</span>
            <div><strong>{r.title}</strong><span>{r.org}</span><span className="climb-muted">{when(r.term, roleStatus(r))}</span></div>
          </li>
        ))}</ul>
      ) : !incomplete && <p className="climb-muted">No committee or office listed on the Leadership page.</p>}
      {orgs.map((o) => <p key={o} className="profile-org"><strong>{o}:</strong> {about[o]}</p>)}
    </section>
  );
}

function Climbs({ climbs, onClose, incomplete }: { climbs: OfficerClimb[]; onClose: () => void; incomplete: boolean }) {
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
      ) : !incomplete && <p className="climb-muted">None listed on this site yet.</p>}
      {climbs.length > SHOW && <button type="button" className="link-button" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${climbs.length} →`}</button>}
    </section>
  );
}

const climbDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' });
function RecentClimbResults({ uid, current, onClose, onRetry }: { uid: string; current: { climbs: ProfileClimb[] | null } | null; onClose: () => void; onRetry: () => void }) {
  if (!uid) return <p>This person has no linked account.</p>;
  if (!current) return <p role="status">Loading recent climbs…</p>;
  if (current.climbs === null) return <><p role="alert">Recent climbs could not be loaded.</p><button type="button" className="link-button" onClick={onRetry}>Retry recent climbs</button></>;
  if (!current.climbs.length) return <p className="climb-muted">No completed climbs found.</p>;
  return <ul className="li-two">{current.climbs.slice(0, 10).map((climb) => (
    <li className="li-row" key={climb.id}>
      <span className="li-mark" aria-hidden="true">▲</span>
      <div><strong>{[...(climb.joined ? ['Joined'] : []), ...climb.roles].join(' · ')}</strong><Link to={`/climbs/${climb.id}`} onClick={onClose}>{climb.title}</Link><span className="climb-muted">{when(climb.kind, climb.dates || climbDate.format(new Date(climb.start)))}</span></div>
    </li>
  ))}</ul>;
}

function RecentClimbs({ uid, onClose }: { uid: string; onClose: () => void }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ uid: string; attempt: number; climbs: ProfileClimb[] | null } | null>(null);
  useEffect(() => {
    if (!uid) return;
    let active = true;
    loadProfileClimbs(uid).then(
      (climbs) => { if (active) setLoaded({ uid, attempt, climbs }); },
      () => { if (active) setLoaded({ uid, attempt, climbs: null }); },
    );
    return () => { active = false; };
  }, [uid, attempt]);
  const current = loaded?.uid === uid && loaded.attempt === attempt ? loaded : null;
  return (
    <section className="li-section" aria-label="Recent climbs">
      <h3>Recent climbs</h3>
      <RecentClimbResults uid={uid} current={current} onClose={onClose} onRetry={() => setAttempt((n) => n + 1)} />
    </section>
  );
}

const FOUNDED = 'Founded MMS at the summit of Mt. Makiling in March 1994.';
const NO_FACTS: ProfileFacts = { groups: [], batch: null };
function aboutOf(docs: Doc[] | null | undefined, climbs: Doc[] | null | undefined, committees: Doc[] | null | undefined, facts: ProfileFacts, uid: string, name: string): About {
  const posts = leadershipPosts(docs, { incoming: true });
  const heads = committeeHeads(committees, uid, name);
  const founder = isFounder(name, uid);
  const leadership = postsOf(posts, uid, name);
  const current = [...leadership.filter((r) => r.current), ...heads.map((h) => h.role)];
  return {
    roles: [...current, ...groupRoles(facts.groups, current), ...leadership.filter((r) => !r.current), ...(founder ? [FOUNDER] : [])],
    climbs: officerClimbs(name, climbs ?? [], '', new Date(), uid),
    batch: facts.batch ? String(facts.batch) : '',
    about: { ...ORG_ABOUT, ...Object.fromEntries(heads.filter((h) => h.about).map((h) => [h.role.org, h.about])), ...(founder ? { MMS: FOUNDED } : {}) },
  };
}

// Leadership, Committees and the climb log are public; account facts require sign-in.
function useAbout(uid: string, name: string, signedIn: boolean, attempt: number): AboutResult | null {
  const [loaded, setLoaded] = useState<{ uid: string; name: string; signedIn: boolean; result: AboutResult } | null>(null);
  useEffect(() => {
    let live = true;
    const facts = signedIn && uid ? loadProfileFacts(uid) : Promise.resolve(NO_FACTS);
    Promise.allSettled([loadOfficers(), loadClimbLog(), loadCommittees(), facts]).then(([officers, climbs, committees, account]) => {
      if (!live) return;
      const docs = officers.status === 'fulfilled' ? officers.value : undefined;
      const climbDocs = climbs.status === 'fulfilled' ? climbs.value : undefined;
      const committeeDocs = committees.status === 'fulfilled' ? committees.value : undefined;
      setLoaded({ uid, name, signedIn, result: {
        about: aboutOf(docs, climbDocs, committeeDocs, account.status === 'fulfilled' ? account.value : NO_FACTS, uid, name),
        accountError: account.status === 'rejected',
        rolesError: docs === undefined || committeeDocs === undefined,
        climbsError: climbDocs === undefined,
      } });
    });
    return () => { live = false; };
  }, [uid, name, signedIn, attempt]);
  return loaded?.uid === uid && loaded.name === name && loaded.signedIn === signedIn ? loaded.result : null;
}

// The header's lines: top current role, where it was opened from (unless it only repeats a role), batch, counts.
const countLine = (about: About) => when(`${about.roles.length} MMS ${about.roles.length === 1 ? 'role' : 'roles'}`, about.climbs.length ? `${about.climbs.length} climbs as an officer` : '');
// Where it was opened from, unless it only repeats a role shown above ("President · Executive Committee").
const contextLine = (roles: RoleItem[], here?: ProfileContext) =>
  (here && !roles.some((r) => r.title.toLowerCase().includes(here.role.toLowerCase())) ? when(here.role, here.title, here.dates) : '');

// The header's lines: top current role, where it was opened from, batch, counts.
function headerLines(about: About | null, here?: ProfileContext): string[] {
  const roles = about?.roles ?? [];
  const top = roles.find((r) => r.current) ?? roles.find((r) => r === FOUNDER);
  return [top ? when(top.title, top.org, top.term) : '', contextLine(roles, here), about?.batch ? `Batch ${about.batch}` : '', about ? countLine(about) : ''];
}

function Header({ uid, name, here, about, incomplete }: { uid: string; name: string; here?: ProfileContext; about: About | null; incomplete: boolean }) {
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
        {stats && !incomplete && <p className="profile-stats">{stats}</p>}
        {!signedIn && uid && <p className="climb-muted">Sign in to see their photo.</p>}
      </div>
    </header>
  );
}

function ProfileErrors({ result, signedIn, onRetry }: { result: AboutResult; signedIn: boolean; onRetry: () => void }) {
  const climbsError = !signedIn && result.climbsError;
  return (
    <>
      {result.accountError && <p role="status">Account roles and batch could not be loaded.</p>}
      {result.rolesError && <p role="status">Published roles could not be loaded.</p>}
      {climbsError && <p role="status">Officer climbs could not be loaded.</p>}
      {(result.accountError || result.rolesError || climbsError) && <button type="button" className="link-button" onClick={onRetry}>Retry profile details</button>}
    </>
  );
}

// A person's public profile (photo for signed-in visitors only): MMS roles with what each body does, and climbs they served on.
export default function PublicProfile({ uid, name, here, onClose }: { uid: string; name: string; here?: ProfileContext; onClose: () => void }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const [attempt, setAttempt] = useState(0);
  const result = useAbout(uid, name, signedIn, attempt);
  const about = result?.about ?? null;
  // A portal: opened from inside a card, the card's styles would otherwise reach into the pop-up.
  return createPortal(
    <Modal title={`${name}'s profile`} cover wide onClose={onClose}>
      <article className="profile-card" aria-label={`${name}'s profile`}>
        <Header uid={uid} name={name} here={here} about={about} incomplete={Boolean(result?.accountError || result?.rolesError || result?.climbsError)} />
        {result && about ? (
          <div className="profile-one">
            <ProfileErrors result={result} signedIn={signedIn} onRetry={() => setAttempt((n) => n + 1)} />
            <Roles roles={about.roles} about={about.about} incomplete={result.rolesError || result.accountError} />
            {signedIn ? <RecentClimbs uid={uid} onClose={onClose} /> : <Climbs climbs={about.climbs} onClose={onClose} incomplete={result.climbsError} />}
          </div>
        ) : <p role="status" className="climb-muted profile-foot">Loading…</p>}
      </article>
    </Modal>,
    document.body,
  );
}
