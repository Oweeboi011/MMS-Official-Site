import { useEffect, useState } from 'react';
import { PERIODS, type BoardsDoc, type Period } from '../data/memberLeaderboard';
import { manilaStamp } from '../lib/manila';
import { loadBoards } from '../services/memberBoards';
import { useAccount } from '../services/useAccount';
import Avatar from './Avatar';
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

function Boards() {
  const { doc, error } = useBoards(true);
  const [period, setPeriod] = useState<Period>('year');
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
        {doc.periods[period].map((b) => (
          <section key={b.title} className="leaderboard" aria-label={b.title}>
            <h3>{b.title}</h3>
            {b.leaders.length ? (
              <ol>{b.leaders.map((l) => <li key={l.uid}><Avatar uid={l.uid} name={l.name} /><strong>{l.name}</strong><span className="climb-muted">{l.label}</span></li>)}</ol>
            ) : <p className="climb-muted">No one yet.</p>}
          </section>
        ))}
      </div>
      <p className="climb-muted">Counts come from climb registrations, climb officers, training attendance and talks on record.</p>
    </>
  );
}

// Members only, like the Sportfest scoreboard: signed-out visitors are asked to sign in.
export default function MemberLeaderboards() {
  const state = useAccount();
  return (
    <section className="section page-section"><div className="shell">
      {state.status === 'signedIn' && <Boards />}
      {state.status === 'loading' && <p role="status">Checking your sign-in…</p>}
      {state.status !== 'signedIn' && state.status !== 'loading' && <div className="register-shell"><p>The leaderboards are for signed-in members. Sign in to see them.</p><SignInForm /></div>}
    </div></section>
  );
}
