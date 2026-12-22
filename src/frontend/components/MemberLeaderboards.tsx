import { useEffect, useState } from 'react';
import { PERIODS, type Board, type BoardsDoc, type LeaderProfile, type Period } from '../data/memberLeaderboard';
import { manilaStamp } from '../lib/manila';
import { loadBoards } from '../services/memberBoards';
import { useAccount } from '../services/useAccount';
import Avatar from './Avatar';
import BatchMark from './BatchMark';
import LeaderProfilePeek from './LeaderProfilePeek';
import SignInForm from './SignInForm';

// Loads memberBoards/current once: undefined while loading, null when none published yet.
export function useBoards(on: boolean) {
  const [doc, setDoc] = useState<BoardsDoc | null | undefined>(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!on) return undefined;
    let live = true;
    loadBoards().then((d) => { if (live) setDoc(d); }, (e: Error) => { if (live) setError(`Couldn’t load the leaderboards: ${e.message}`); });
    return () => { live = false; };
  }, [on]);
  return { doc, error };
}

function BoardCard({ b, me, people, onOpen }: { b: Board; me: string; people: Record<string, LeaderProfile>; onOpen: (p: LeaderProfile) => void }) {
  return (
    <section className="leaderboard" aria-label={b.title}>
      <h3>{b.title}</h3>
      {b.leaders.length ? (
        <ol>{b.leaders.map((l) => {
          const p = people[l.uid];
          const name = p ? <button type="button" className="link-button" onClick={() => onOpen(p)}>{l.name}</button> : <strong>{l.name}</strong>;
          return <li key={l.uid}>{b.team ? <BatchMark id={l.uid} name={l.name} /> : <Avatar uid={l.uid} name={l.name} />}<div>{name}{l.uid === me && <strong> (you)</strong>}</div><span className="climb-muted">{l.label}</span></li>;
        })}</ol>
      ) : <p className="climb-muted">No one yet.</p>}
    </section>
  );
}

function Boards({ me }: { me: string }) {
  const { doc, error } = useBoards(true);
  const [period, setPeriod] = useState<Period>('year');
  const [open, setOpen] = useState<LeaderProfile | null>(null);
  if (error) return <p role="alert">{error}</p>;
  if (doc === undefined) return <p role="status">Loading the leaderboards…</p>;
  if (!doc) return <p className="climb-muted">No leaderboards yet. They appear once an admin opens the Members page.</p>;
  return (
    <>
      <div className="sf-head">
        <h2>Climb leaderboards</h2>
        <div className="editor-field"><label htmlFor="lb-period">Period</label>
          <select id="lb-period" value={period} onChange={(e) => setPeriod(e.target.value as Period)}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        {doc.at > 0 && <small className="climb-muted">Updated {manilaStamp(doc.at)}</small>}
      </div>
      <div className="leaderboards">
        {doc.periods[period].map((b) => <BoardCard key={`${period}-${b.title}`} b={b} me={me} people={doc.people} onOpen={setOpen} />)}
      </div>
      <p className="climb-muted">Counts come from climb registrations (confirmed, not a no-show), climb officers, training attendance and talks on record. Tap a name to see their profile.</p>
      {open && <LeaderProfilePeek p={open} onClose={() => setOpen(null)} />}
    </>
  );
}

// Members only, like the Sportfest scoreboard: signed-out visitors are asked to sign in.
export default function MemberLeaderboards() {
  const state = useAccount();
  return (
    <section className="section page-section"><div className="shell">
      {state.status === 'signedIn' && <Boards me={state.account.uid} />}
      {state.status === 'loading' && <p role="status">Checking your sign-in…</p>}
      {state.status !== 'signedIn' && state.status !== 'loading' && <div className="register-shell"><p>The leaderboards are for signed-in members. Sign in to see them.</p><SignInForm /></div>}
    </div></section>
  );
}
