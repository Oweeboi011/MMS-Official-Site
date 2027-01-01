import { useState } from 'react';
import { GEAR_HISTORY_MAX, historyText, matchesHistory, type GearEvent } from '../data/gear';
import { manilaStamp } from '../lib/manila';
import { listGearHistory } from '../services/gear';
import DataTable from './DataTable';

// Every time gear went out or came back, newest first. Read only when opened.
export default function GearHistory() {
  const [events, setEvents] = useState<GearEvent[] | null>(null);
  const [error, setError] = useState('');
  const [find, setFind] = useState('');
  const load = () => {
    setError('');
    listGearHistory().then(setEvents, (e: Error) => setError(`Couldn’t load the borrow history: ${e.message}`));
  };
  const shown = events?.filter((e) => matchesHistory(e, find)) ?? [];
  return (
    <details className="register-section" onToggle={(e) => { if (e.currentTarget.open) load(); }}>
      <summary><strong>Borrow history</strong></summary>
      <p className="climb-muted">Recorded by itself when a holder is added, changed or removed. Changes take a few seconds to appear; close and reopen to refresh.</p>
      {error && <p role="alert" className="field-error">{error}</p>}
      {!events && !error && <p role="status">Loading…</p>}
      {events?.length === 0 && <p>Nothing recorded yet.</p>}
      {events && events.length > 0 && (
        <>
          <div className="editor-field"><label htmlFor="gear-find">Find gear or a person</label><input id="gear-find" type="search" value={find} onChange={(e) => setFind(e.target.value)} /></div>
          {shown.length === 0 ? <p role="status">No match.</p> : (
            <DataTable caption="Borrow history" head={['Gear', 'Person', 'What happened', 'When']}>
              {shown.map((e) => <tr key={e.id}><th scope="row">{e.gear}</th><td>{e.name}</td><td>{historyText(e)}</td><td>{manilaStamp(e.at)}</td></tr>)}
            </DataTable>
          )}
          {events.length >= GEAR_HISTORY_MAX && <p className="climb-muted">Showing the latest {GEAR_HISTORY_MAX}.</p>}
        </>
      )}
    </details>
  );
}
