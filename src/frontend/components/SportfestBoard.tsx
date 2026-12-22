import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  SCORING_TABLE, pollEvery, STATUS_LABEL, TRIBES, boardGames, withLive, TRIBE_COLORS, boardYear, boardYears, computeTribeTotals, gameDate, playedOrder, pointsFromPlacement, pointsLabel, yearProgress, type Game, type Placement, type Score, type Tribe,
} from '../data/sportfest';
import { loadGames, loadLive, loadScores } from '../services/sportfest';
import { useAccount } from '../services/useAccount';
import { manilaStamp, manilaYear } from '../lib/manila';
import DataTable from './DataTable';
import SignInForm from './SignInForm';
import SportfestGameActions from './SportfestGameActions';

const MEDAL: Record<Placement, string> = { 1: '🥇', 2: '🥈', 3: '🥉', 4: '4th' };
const ORDINAL = ['1st', '2nd', '3rd', '4th'];
const tribeStyle = (tribe: Tribe) => ({ '--tribe': TRIBE_COLORS[tribe] }) as React.CSSProperties;

function Standings({ scores, year }: { scores: Score[]; year: number }) {
  const totals = computeTribeTotals(scores);
  if (!scores.length) return <p className="climb-muted">No scores for {year} yet. Check back soon.</p>;
  return (
    <DataTable caption={`Overall standings, ${year}`} head={['Rank', 'Tribe', '🥇 Gold', '🥈 Silver', '🥉 Bronze', '4th', 'Points']} num={['🥇 Gold', '🥈 Silver', '🥉 Bronze', '4th', 'Points']}>
      {totals.map((t, i) => (
        <tr key={t.tribe} className="sf-tribe" style={tribeStyle(t.tribe)}>
          <th scope="row">{ORDINAL[i]}</th>
          <td className="sf-name">{t.tribe}</td>
          <td className="num">{t.gold}</td><td className="num">{t.silver}</td><td className="num">{t.bronze}</td><td className="num">{t.fourth}</td>
          <td className="num"><strong>{t.totalPoints}</strong></td>
        </tr>
      ))}
    </DataTable>
  );
}

type Edit = (() => Promise<void>) | null; // admins: refresh after a save; null for everyone else

function GameResults({ games, scores, year, edit }: { games: Game[]; scores: Score[]; year: number; edit: Edit }) {
  return (
    <DataTable className="sf-results" caption={`Game results by tribe, ${year}`} head={['Game', 'Category', 'Status', 'Date', ...TRIBES, ...(edit ? ['Update'] : [])]}>
      {games.map((g) => {
        const byTribe = new Map<Tribe, Score>(scores.filter((s) => s.gameId === g.id).map((s) => [s.tribe, s]));
        return (
          <tr key={g.id}>
            <th scope="row">{g.name}</th><td>{g.category}</td><td>{g.status === 'ongoing' ? <strong>{STATUS_LABEL.ongoing}</strong> : STATUS_LABEL[g.status]}</td><td>{gameDate(g.date) || '—'}</td>
            {TRIBES.map((tribe) => {
              const s = byTribe.get(tribe);
              return <td key={tribe} title={s ? `${ORDINAL[s.placement - 1]} place` : undefined}>{s ? `${MEDAL[s.placement]} ${pointsLabel(s.points)}` : '—'}</td>;
            })}
            {edit && <td><SportfestGameActions game={g} scores={[...byTribe.values()]} onSaved={edit} /></td>}
          </tr>
        );
      })}
    </DataTable>
  );
}

function Schedule({ games, edit }: { games: Game[]; edit: Edit }) {
  if (!games.length) return null;
  return (
    <>
      <h3>Coming up</h3>
      <DataTable caption="Games still to play" head={['Game', 'Category', 'Date', 'Points', ...(edit ? ['Update'] : [])]} num={['Points']}>
        {games.map((g) => <tr key={g.id}><th scope="row">{g.name}</th><td>{g.category}</td><td>{gameDate(g.date) || 'To be announced'}</td><td className="num">{g.maxPoints}</td>{edit && <td><SportfestGameActions game={g} scores={[]} onSaved={edit} /></td>}</tr>)}
      </DataTable>
    </>
  );
}

function Summary({ games, scores }: { games: Game[]; scores: Score[] }) {
  const p = yearProgress(games);
  const [lead] = computeTribeTotals(scores);
  const parts = [`${p.done} of ${p.total} games done`];
  if (scores.length && lead) parts.push(`${lead.tribe} leads with ${lead.totalPoints} points`);
  if (p.live.length) parts.push(`live now: ${p.live.map((g) => g.name).join(', ')}`);
  return <p className="sf-summary">{parts.join(' · ')}.</p>;
}

function ScoringSystem() {
  return (
    <>
      <h3>Scoring system</h3>
      <p className="climb-muted">Class A pays 5 : 3 : 2 : 1 of the game’s top points, Class B pays fixed points, and Classes C and D pay 100, 75, 50 and 25 percent. Tied tribes share a place.</p>
      <DataTable caption="Points per place" head={['Class', ...ORDINAL]} num={ORDINAL}>
        {SCORING_TABLE.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            {([1, 2, 3, 4] as const).map((p) => <td key={p} className="num">{pointsFromPlacement(p, row.maxPoints, row.gameClass)}</td>)}
          </tr>
        ))}
      </DataTable>
    </>
  );
}

type Data = { games: Game[]; scores: Score[]; at: number };

// This year's board re-reads its one summary doc while the tab is visible: every 30 s with a game live, else every 5 min.
function useLivePoll(every: number, tick: () => void) {
  useEffect(() => {
    if (!every) return undefined;
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') tick(); }, every);
    return () => window.clearInterval(id);
  }, [every, tick]);
}

function YearPicker({ year, options }: { year: number; options: number[] }) {
  const [, setParams] = useSearchParams();
  if (options.length < 2) return null;
  return (
    <div className="editor-field sf-year"><label htmlFor="sf-year">Year</label>
      <select id="sf-year" value={year} onChange={(e) => setParams({ year: e.target.value }, { replace: true })}>{options.map((y) => <option key={y} value={y}>{y}</option>)}</select>
    </div>
  );
}

function useBoard() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [params] = useSearchParams();
  const load = useCallback(() => Promise.all([loadGames(), loadScores()]).then(
    ([games, scores]) => { setData({ games, scores, at: Date.now() }); setError(''); },
    (e: Error) => setError(`Couldn’t load the scoreboard: ${e.message}`),
  ), []);
  useEffect(() => { void load(); }, [load]);
  const thisYear = manilaYear(new Date());
  const year = data ? boardYear(params.get('year'), data.games, thisYear) : thisYear;
  const live = Boolean(data?.games.some((g) => g.year === year && g.status === 'ongoing'));
  // One read (the year's summary); the full lists only when it doesn't exist yet.
  const fetchLive = useCallback(() => loadLive(year).then(
    (l) => (l ? setData((d) => d && { ...withLive(d, l), at: l.at || Date.now() }) : load()),
    () => undefined,
  ), [year, load]);
  const tick = useCallback(() => { void fetchLive(); }, [fetchLive]);
  useLivePoll(pollEvery(year, thisYear, live), tick);
  const refresh = () => { setLoading(true); void fetchLive().finally(() => setLoading(false)); };
  return { data, error, loading, refresh, year, live, thisYear, fetchLive };
}

function Board({ admin }: { admin: boolean }) {
  const { data, error, loading, refresh, year, live, thisYear, fetchLive } = useBoard();
  const edit: Edit = admin ? async () => { await fetchLive(); } : null;
  if (error && !data) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Loading the scoreboard…</p>;
  const games = boardGames(data.games, data.scores, year);
  const ids = new Set(games.map((g) => g.id));
  const scores = data.scores.filter((s) => ids.has(s.gameId));
  const played = games.filter((g) => g.status !== 'upcoming').sort(playedOrder);
  const latest = boardYears(data.games, thisYear).find((y) => y !== year && data.games.some((g) => g.year === y));
  return (
    <section className="section page-section"><div className="shell">
      <div className="sf-head">
        <h2>Sportfest {year}</h2>
        <YearPicker year={year} options={boardYears(data.games, thisYear)} />
        <button type="button" className="chip" disabled={loading} onClick={refresh}>{loading ? 'Refreshing…' : 'Refresh'}</button>
        {admin && <Link className="chip" to="/admin/sportfest">Manage games</Link>}
        <small className="climb-muted" role="status">{live && <strong>Live · updates every 30 s · </strong>}Updated {manilaStamp(data.at)}</small>
      </div>
      {error && <p role="alert">{error}</p>}
      {games.length ? <Summary games={games} scores={scores} /> : (
        <p>No games for {year} yet.{latest && <> <Link to={`?year=${latest}`}>See {latest} results</Link>.</>}</p>
      )}
      <h3>Overall standings</h3>
      <Standings scores={scores} year={year} />
      {played.length > 0 && <><h3>Game results</h3><GameResults games={played} scores={scores} year={year} edit={edit} /></>}
      <Schedule games={games.filter((g) => g.status === 'upcoming')} edit={edit} />
      <ScoringSystem />
    </div></section>
  );
}

// Members only: signed-out visitors are asked to sign in first (the data is not public).
export default function SportfestBoard() {
  const state = useAccount();
  if (state.status === 'signedIn') return <Board admin={state.account.role === 'admin'} />;
  return (
    <section className="section page-section"><div className="shell register-shell">
      {state.status === 'loading' ? <p role="status">Checking your sign-in…</p> : <><p>The Sportfest scoreboard is for signed-in members. Sign in to see it.</p><SignInForm /></>}
    </div></section>
  );
}
