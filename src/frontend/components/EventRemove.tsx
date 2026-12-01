import { useState } from 'react';
import { eventDraft } from '../data/entryBlocks';
import type { CalendarEvent } from '../lib/monthGrid';

// Admin "Remove event", confirmed inside the modal (no browser pop-up). Firebase loads only on confirm.
export default function EventRemove({ event, onBack }: { event: CalendarEvent; onBack: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const remove = async () => {
    setBusy(true);
    setError('');
    try {
      const [{ currentAccount }, { removeCalendarEvent }, { forgetPublicData }, { isPlanned }] = await Promise.all([
        import('../services/auth'), import('../services/contentEntries'), import('../services/publicData'), import('../data/plannedEvents'),
      ]);
      const account = await currentAccount();
      if (!account) throw new Error('Sign in again to remove events.');
      await removeCalendarEvent(account, event, eventDraft(event), isPlanned(event));
      forgetPublicData();
      window.location.reload(); // the calendar shows without it
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Could not remove the event. Try again.');
      setBusy(false);
    }
  };
  return (
    <div className="event-sheet">
      <h2 className="event-title">Remove “{event.title}”?</h2>
      <p>It disappears from the calendar for everyone. Going and Interested answers are not kept.</p>
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="editor-actions">
        <button type="button" className="btn btn-danger" disabled={busy} onClick={() => void remove()}>{busy ? 'Removing…' : 'Remove event'}</button>
        <button type="button" className="btn" disabled={busy} onClick={onBack}>Keep it</button>
      </div>
    </div>
  );
}
