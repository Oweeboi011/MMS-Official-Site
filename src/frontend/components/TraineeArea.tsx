import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { PrivateDetails } from '../data/climbPrivate';
import { rightsFor } from '../data/contentRights';
import type { Account } from '../services/auth';
import { loadEventPrivate, loadEventPrivateRaw, saveEventPrivate } from '../services/eventPrivate';
import { useAccount } from '../services/useAccount';
import MeetingsEditor, { type LinksStore } from './admin/MeetingsEditor';
import PrivateLinks from './PrivateLinks';

const edits = (a: Account) => rightsFor({ role: a.role, groups: a.groups ?? [] }, 'calendar').submit;
const SAVED = 'Saved. Trainees see the changes now.';

function Editor({ eventId, onSaved }: { eventId: string; onSaved: () => void }) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const store = useMemo<LinksStore>(() => ({ load: () => loadEventPrivateRaw(eventId).then((d) => ({ meetings: d.meetings, resources: d.resources })), save: (v) => saveEventPrivate(eventId, v) }), [eventId]);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setStatus('');
    try {
      await action();
      setStatus(SAVED);
      onSaved();
      return true;
    } catch (e) {
      setStatus(`Could not save the meetings and materials: ${(e as Error).message}`);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <MeetingsEditor store={store} title="Edit meetings and training materials (trainees only)" meetingsLabel="Meetings" resourcesLabel="Training materials" run={run} busy={busy} />
      {status && <p role={status === SAVED ? 'status' : 'alert'}>{status}</p>}
    </>
  );
}

function Load({ account, eventId }: { account: Account; eventId: string }) {
  const [info, setInfo] = useState<PrivateDetails | null | undefined>(undefined);
  const editor = edits(account);
  const reload = useCallback(() => loadEventPrivate(eventId).then(setInfo, () => setInfo(null)), [eventId]);
  useEffect(() => { void reload(); }, [reload]);
  if (info === undefined) return <p role="status">Loading…</p>;
  const empty = info && !info.meetings.length && !info.resources.length;
  return (
    <>
      {!info && <p className="climb-muted">Meeting links and training materials show here once you’re on this session’s trainee list.</p>}
      {info && empty && <p className="climb-muted">No meetings or training materials posted yet.</p>}
      {info && <PrivateLinks info={info} meeting="Meeting" links="Training materials" />}
      {editor && <Editor eventId={eventId} onSaved={() => void reload()} />}
    </>
  );
}

// Trainees-only meeting links and materials for a training session (eventPrivate), like a climb's registrant section.
export default function TraineeArea({ eventId }: { eventId: string }) {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') body = <Load account={state.account} eventId={eventId} />;
  else if (state.status !== 'loading') body = <p className="climb-muted">On this session’s trainee list? <Link to="/account/sign-in">Sign in</Link> to see meeting links and training materials.</p>;
  return <section className="climb-block no-print" aria-labelledby="event-trainees-only"><h2 id="event-trainees-only">For trainees</h2>{body}</section>;
}
