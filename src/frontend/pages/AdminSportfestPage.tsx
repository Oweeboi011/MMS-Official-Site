import { useState } from 'react';
import Modal from '../components/Modal';
import PageHero from '../components/PageHero';
import { AdminGate } from '../components/admin/RegistrationTable';
import { GameForm, ResultsForm } from '../components/admin/SportfestForms';
import { useAdminList } from '../components/admin/useAdminList';
import { manilaYear } from '../lib/manila';
import { STATUS_LABEL, gameDate, duplicateIds, gamesForYear, needsResults, yearCounts, years, type Game, type GameFields, type Score } from '../data/sportfest';
import AdminStats from '../components/admin/AdminStats';
import { loadGames, loadScores, publishLive, removeGame, saveGame, saveResults } from '../services/sportfest';

type Editing = { kind: 'game'; game?: Game } | { kind: 'results'; game: Game } | null;
interface Row { game: Game; scores: Score[] }

async function loadRows(): Promise<Row[]> {
  const [games, scores] = await Promise.all([loadGames(), loadScores()]);
  return games.map((game) => ({ game, scores: scores.filter((s) => s.gameId === game.id) })).sort((a, b) => b.game.year - a.game.year || a.game.name.localeCompare(b.game.name));
}

function Toolbar({ copy, from, busy, onAdd, onCopy }: { copy: GameFields[]; from: number; busy: boolean; onAdd: () => void; onCopy: () => void }) {
  return (
    <p className="editor-actions">
      <button type="button" className="btn btn-primary" onClick={onAdd}>Add a game</button>
      {copy.length > 0 && <button type="button" className="btn" disabled={busy} onClick={onCopy}>Copy {copy.length} game{copy.length === 1 ? '' : 's'} from {from}</button>}
    </p>
  );
}

// Deleting a game also deletes its results, so a second click confirms.
function DeleteGame({ game, busy, onDelete }: { game: Game; busy: boolean; onDelete: () => void }) {
  const [confirm, setConfirm] = useState(false);
  if (!confirm) return <button type="button" className="chip" disabled={busy} onClick={() => setConfirm(true)}>Delete</button>;
  return (
    <>
      <button type="button" className="chip" disabled={busy} onClick={onDelete}>Yes, delete {game.name} and its results</button>{' '}
      <button type="button" className="chip" disabled={busy} onClick={() => setConfirm(false)}>Keep</button>
    </>
  );
}

function resultsLabel(game: Game, placed: number) {
  if (needsResults(game, placed)) return <span className="dupe-tag">⚠ Completed, no results yet</span>;
  return placed ? `${placed} of 4 placed` : 'None yet';
}

function GameRow({ game, placed, dupe, busy, onResults, onEdit, onDelete }: { game: Game; placed: number; dupe: boolean; busy: boolean; onResults: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <tr>
      <td data-label="Game"><strong>{game.name}</strong><small className="cell-note">{game.category}{game.date && ` · ${gameDate(game.date)}`}</small></td>
      <td data-label="Class">{`${game.gameClass} · ${game.maxPoints}`}</td>
      <td data-label="Status">{STATUS_LABEL[game.status]}{dupe && <small className="cell-note">Repeats a played game: safe to delete</small>}</td>
      <td data-label="Results">{resultsLabel(game, placed)}</td>
      <td>
        <div className="editor-actions">
          <button type="button" className="chip" disabled={busy} onClick={onResults}>Results</button>
          <button type="button" className="chip" disabled={busy} onClick={onEdit}>Edit</button>
          <DeleteGame game={game} busy={busy} onDelete={onDelete} />
        </div>
      </td>
    </tr>
  );
}

function Editor({ editing, rows, year, busy, run, onClose }: { editing: Editing; rows: Row[]; year: number; busy: boolean; run: (a: () => Promise<void>) => Promise<boolean>; onClose: () => void }) {
  if (editing?.kind === 'game') return <Modal title={editing.game ? `Edit ${editing.game.name}` : 'Add a game'} busy={busy} onClose={onClose}><GameForm game={editing.game} year={year} busy={busy} onCancel={onClose} onSave={(input) => run(() => saveGame(editing.game?.id ?? null, input))} /></Modal>;
  if (editing?.kind === 'results') return <Modal title={`Results · ${editing.game.name}`} narrow busy={busy} onClose={onClose}><ResultsForm game={editing.game} scores={rows.find((r) => r.game.id === editing.game.id)?.scores ?? []} busy={busy} onCancel={onClose} onSave={(p) => run(() => saveResults(editing.game, p))} /></Modal>;
  return null;
}

function YearTiles({ rows }: { rows: Row[] }) {
  const c = yearCounts(rows.map((r) => ({ game: r.game, placed: r.scores.length })));
  return <AdminStats items={[['Games', String(c.games)], ['Upcoming', String(c.upcoming)], ['Ongoing', String(c.ongoing)], ['Completed', String(c.completed)], ['Completed, no results', String(c.noResults), c.noResults > 0]]} />;
}

function Games() {
  const { rows, message, busy, run } = useAdminList(loadRows);
  const [editing, setEditing] = useState<Editing>(null);
  const [year, setYear] = useState(manilaYear(new Date()));
  if (!rows) return <p role="status">{message || 'Loading games…'}</p>;
  const next = manilaYear(new Date()) + 1; // set up next year's games ahead
  const options = [...new Set([year, next, ...years(rows.map((r) => r.game))])].sort((a, b) => b - a);
  const shown = rows.filter((r) => r.game.year === year);
  const dupes = duplicateIds(rows.map((r) => r.game), new Set(rows.filter((r) => r.scores.length).map((r) => r.game.id)));
  const copy = gamesForYear(rows.map((r) => r.game), year - 1, year);
  return (
    <>
      <div className="editor-field" style={{ maxWidth: 200 }}><label htmlFor="sf-admin-year">Year</label>
        <select id="sf-admin-year" value={year} onChange={(e) => setYear(Number(e.target.value))}>{options.map((y) => <option key={y} value={y}>{y}</option>)}</select>
      </div>
      {shown.length > 0 && <YearTiles rows={shown} />}
      <Editor editing={editing} rows={rows} year={year} busy={busy} run={run} onClose={() => setEditing(null)} />
      <Toolbar copy={copy} from={year - 1} busy={busy} onAdd={() => setEditing({ kind: 'game' })} onCopy={() => void run(async () => { for (const g of copy) { await saveGame(null, g, false); } await publishLive(year); })} />
      {message && <p role="status">{message}</p>}
      {shown.length === 0 ? <p>No games for {year} yet.</p> : (
        <div className="admin-table card-table"><table>
          <thead><tr><th scope="col">Game</th><th scope="col">Class</th><th scope="col">Status</th><th scope="col">Results</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
          <tbody>
            {shown.map(({ game, scores }) => <GameRow key={game.id} game={game} placed={scores.length} dupe={dupes.has(game.id)} busy={busy} onResults={() => setEditing({ kind: 'results', game })} onEdit={() => setEditing({ kind: 'game', game })} onDelete={() => void run(() => removeGame(game))} />)}
          </tbody>
        </table></div>
      )}
      <p className="climb-muted">Members see the scoreboard on Activities → Sportfest Scoreboard once they sign in. Deleting a game also deletes its results.</p>
    </>
  );
}

export default function AdminSportfestPage() {
  return (
    <>
      <PageHero compact eyebrow="Admin" title="Sportfest scoreboard" intro="Games, placements and the tribe standings for Sportfest and Beachineering." image="/images/page-surveys.webp" />
      <main><section className="section page-section"><div className="shell"><AdminGate>{() => <Games />}</AdminGate></div></section></main>
    </>
  );
}
