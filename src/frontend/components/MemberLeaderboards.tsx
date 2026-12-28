import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BOARD_GROUPS, myPlaces, PERIODS, placeOf, type Board, type BoardsDoc, type LeaderProfile, type Period } from '../data/memberLeaderboard';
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

const MEDAL = ['🥇', '🥈', '🥉'];

function BoardCard({ b, hint, me, people, onOpen }: { b: Board; hint?: string; me: string; people: Record<string, LeaderProfile>; onOpen: (p: LeaderProfile) => void }) {
  return (
    <section className="leaderboard" aria-label={b.title}>
      <h3>{b.title}</h3>
      {hint && <p className="climb-muted"><small>{hint}</small></p>}
      {b.leaders.length ? (
        <ol>{b.leaders.map((l, i) => {
          const p = people[l.uid];
          const place = placeOf(b.leaders, i);
          const name = p ? <button type="button" className="link-button" onClick={() => onOpen(p)}>{l.name}</button> : <strong>{l.name}</strong>;
          return (
            <li key={l.uid}>{b.team ? <BatchMark id={l.uid} name={l.name} /> : <Avatar uid={l.uid} name={l.name} />}
              <div>{name}{l.uid === me && <strong> (you)</strong>}</div><span className="climb-muted">{place <= 3 && <span aria-label={`Place ${place}`}>{MEDAL[place - 1]} </span>}{l.label}</span></li>
          );
        })}</ol>
      ) : <p className="climb-muted">No one yet.</p>}
    </section>
  );
}

// Boards in their sections; a board missing from BOARD_GROUPS (older doc) goes under More.
function sections(boards: Board[]) {
  const known = new Set(BOARD_GROUPS.flatMap((g) => Object.keys(g.boards)));
  const out = BOARD_GROUPS.map((g) => ({ title: g.title, items: boards.filter((b) => b.title in g.boards).map((b) => ({ b, hint: g.boards[b.title] })) }));
  return [...out, { title: 'More', items: boards.filter((b) => !known.has(b.title)).map((b) => ({ b, hint: '' })) }].filter((g) => g.items.length);
}

const slug = (title: string) => `lb-${title.toLowerCase().replace(/[^a-z]+/g, '-')}`;
const isPeriod = (v: string | null): v is Period => PERIODS.some(([p]) => p === v);

function Boards({ me }: { me: string }) {
  const { doc, error } = useBoards(true);
  const [params, setParams] = useSearchParams();
  const raw = params.get('period');
  const period: Period = isPeriod(raw) ? raw : 'year';
  const [open, setOpen] = useState<LeaderProfile | null>(null);
  if (error) return <p role="alert">{error}</p>;
  if (doc === undefined) return <p role="status">Loading the leaderboards…</p>;
  if (!doc) return <p className="climb-muted">No leaderboards yet. They appear once an admin opens the Members page.</p>;
  const boards = doc.periods[period];
  const mine = myPlaces(boards, me);
  return (
    <>
      <div className="sf-head">
        <h2>Climb leaderboards</h2>
        <div className="editor-field"><label htmlFor="lb-period">Period</label>
          <select id="lb-period" value={period} onChange={(e) => setParams({ period: e.target.value }, { replace: true })}>{PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </div>
        {doc.at > 0 && <small className="climb-muted">Updated {manilaStamp(doc.at)}</small>}
      </div>
      <p role="status" className="sf-summary">{mine.length ? `You: ${mine.join(' · ')}.` : 'You’re not on a board for this period yet. Join a climb, training or outreach to get on one.'}</p>
      {sections(boards).map((g) => (
        <section key={g.title} aria-labelledby={slug(g.title)}>
          <h3 id={slug(g.title)}>{g.title}</h3>
          <div className="leaderboards">{g.items.map(({ b, hint }) => <BoardCard key={`${period}-${b.title}`} b={b} hint={hint} me={me} people={doc.people} onOpen={setOpen} />)}</div>
        </section>
      ))}
      <p className="climb-muted">Top 10 per board; ties share a place. Tap a name to see their profile. Boards refresh when an admin opens the Members page.</p>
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
