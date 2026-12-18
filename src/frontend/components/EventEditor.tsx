import { useEffect, useState } from 'react';
import { entryActions, type Entry } from '../data/contentEntries';
import { isContentReviewer, rightsFor } from '../data/contentRights';
import { eventDraft } from '../data/eventDraft';
import type { CalendarEvent } from '../lib/monthGrid';
import type { Account } from '../services/auth';
import { loadEntry, saveEntry } from '../services/contentEntries';
import { forgetPublicData } from '../services/publicData';
import { uploadPoster } from '../services/uploads';
import { useAccount } from '../services/useAccount';
import ContentEntryForm from './admin/ContentEntryForm';
import type { Uploader } from './useUpload';

type Loaded = { status: 'loading' } | { status: 'ready'; entry?: Entry } | { status: 'error'; message: string };

// The event's own entry, or none for a sample event (saving then creates its entry).
function useEventEntry(entryId: string | undefined, signedIn: boolean): Loaded {
  const [state, setState] = useState<Loaded>({ status: entryId ? 'loading' : 'ready' });
  useEffect(() => {
    if (!entryId || !signedIn) return undefined;
    let live = true;
    loadEntry(entryId).then(
      (entry) => { if (live) setState(entry ? { status: 'ready', entry } : { status: 'error', message: 'This event was removed.' }); },
      () => { if (live) setState({ status: 'error', message: 'Could not open this event. Try again.' }); },
    );
    return () => { live = false; };
  }, [entryId, signedIn]);
  return state;
}

// Same checks as the Page content list and the rules: reviewers edit any event, TCom only the ones they sent.
function mayEdit(account: Account, entry: Entry | undefined): boolean {
  const person = { role: account.role, groups: account.groups ?? [] };
  if (!rightsFor(person, 'calendar').submit) return false;
  if (!entry) return true;
  const canReview = isContentReviewer(person);
  return canReview || entryActions(entry.status, { mine: entry.submittedBy === account.uid, canReview, canPublish: false }).edit;
}

function Form({ account, event, entry, onDone, onBusyChange }: { account: Account; event: CalendarEvent; entry?: Entry; onDone: () => void; onBusyChange: (busy: boolean) => void }) {
  const person = { role: account.role, groups: account.groups ?? [] };
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (input: Parameters<typeof saveEntry>[1]) => {
    setBusy(true);
    onBusyChange(true);
    setError('');
    try {
      await saveEntry(account, input, isContentReviewer(person));
      forgetPublicData();
      window.location.reload(); // the calendar shows the saved event
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save. Try again.');
      return false;
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  };
  const upload: Uploader = async (file, progress) => {
    onBusyChange(true);
    try { return await uploadPoster(account.uid, file, progress); } finally { onBusyChange(false); }
  };
  return (
    <>
      {error && <p role="alert" className="field-error">{error}</p>}
      <ContentEntryForm person={person} entry={entry} draft={entry ? null : eventDraft(event)} busy={busy} onSave={save} onCancel={onDone} onUpload={upload} />
    </>
  );
}

const heading = (e: CalendarEvent) => (e.title ? 'Edit event' : 'Add event');

// "Edit event" inside the event's modal: only this event, never the whole Page content list.
export default function EventEditor({ event, onDone, onBusyChange }: { event: CalendarEvent; onDone: () => void; onBusyChange: (busy: boolean) => void }) {
  const state = useAccount();
  const signedIn = state.status === 'signedIn';
  const loaded = useEventEntry(event.entryId, signedIn);
  let body = <p role="status">Opening…</p>;
  if (state.status === 'signedOut' || state.status === 'unconfigured') body = <p>Sign in to edit events.</p>;
  else if (state.status === 'error' || loaded.status === 'error') body = <p role="alert">{state.status === 'error' ? state.error : (loaded as { message: string }).message}</p>;
  else if (signedIn && loaded.status === 'ready') {
    body = mayEdit(state.account, loaded.entry)
      ? <Form account={state.account} event={event} entry={loaded.entry} onDone={onDone} onBusyChange={onBusyChange} />
      : <p>Your account can’t edit this event. Ask an admin, BOT or ExeCom.</p>;
  }
  return (
    <div className="event-sheet">
      <h2 className="event-title">{heading(event)}</h2>
      {body}
      {!(signedIn && loaded.status === 'ready' && mayEdit(state.account, loaded.entry)) && <p><button type="button" className="btn" onClick={onDone}>Back</button></p>}
    </div>
  );
}
