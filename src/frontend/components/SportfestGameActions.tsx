import { useState } from 'react';
import { newGameFields, type Game, type GameStatus, type Score } from '../data/sportfest';
import { saveGame, saveResults } from '../services/sportfest';
import { ResultsForm } from './admin/SportfestForms';
import Modal from './Modal';

const NEXT: Partial<Record<GameStatus, { status: GameStatus; label: string }>> = {
  upcoming: { status: 'ongoing', label: 'Start (Live now)' },
  ongoing: { status: 'completed', label: 'Mark done' },
};

// Admins update a game from the scoreboard itself: results, and start / finish. Each save also refreshes the live board.
export default function SportfestGameActions({ game, scores, onSaved }: { game: Game; scores: Score[]; onSaved: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const act = async (action: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError('');
    try {
      await action();
      await onSaved();
      return true;
    } catch (e) {
      setError(`Not saved: ${(e as Error).message}`);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const next = NEXT[game.status];
  return (
    <span className="row-links">
      <button type="button" className="chip" disabled={busy} onClick={() => setOpen(true)}>Scores</button>
      {next && <button type="button" className="chip" disabled={busy} onClick={() => void act(() => saveGame(game.id, { ...newGameFields(game, game.year), status: next.status }))}>{next.label}</button>}
      {error && !open && <small role="alert" className="field-error">{error}</small>}
      {open && (
        <Modal title={`Results · ${game.name}`} narrow busy={busy} onClose={() => setOpen(false)}>
          {error && <p role="alert" className="field-error">{error}</p>}
          <ResultsForm game={game} scores={scores} busy={busy} onCancel={() => setOpen(false)} onSave={(p) => act(() => saveResults(game, p))} />
        </Modal>
      )}
    </span>
  );
}
