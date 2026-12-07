import Avatar from './Avatar';
import { useCallback, useEffect, useState } from 'react';
import { rightsFor } from '../data/contentRights';
import type { Account } from '../services/auth';
import { addParticipant, loadParticipants, removeParticipant, type Participant } from '../services/eventParticipants';
import { useAccount } from '../services/useAccount';
import TraineeSearch from './TraineeSearch';

const sees = (a: Account) => a.role === 'admin' || a.membership?.accountType === 'member';
const edits = (a: Account) => rightsFor({ role: a.role, groups: a.groups ?? [] }, 'calendar').submit;

function Roster({ account, eventId, version }: { account: Account; eventId: string; version: string }) {
  const [list, setList] = useState<Participant[] | null>(null);
  const [error, setError] = useState('');
  const editor = edits(account);
  const reload = useCallback(() => loadParticipants(eventId).then(setList, () => setError('Could not load the trainees.')), [eventId]);
  useEffect(() => { void reload(); }, [reload, version]); // version: the viewer's Going answer changed
  const run = (job: Promise<unknown>) => { setError(''); job.then(reload, () => setError('Could not save. Try again.')); };
  const add = (name: string, uid: string) => {
    setError('');
    return addParticipant(eventId, name, account.uid, uid).then(() => { void reload(); return true; }, () => { setError('Could not save. Try again.'); return false; });
  };
  return (
    <section className="section page-section" id="trainees"><div className="shell">
      <div className="eyebrow">Participants</div>
      <h2>Trainees{list ? ` (${list.length})` : ''}.</h2>
      <p className="climb-muted">Members who press Going are listed here{editor ? '; search for an account or add a name below' : ''}. Only MMS members see the names.</p>
      {list === null && !error && <p role="status">Loading…</p>}
      {list?.length === 0 && <p>No trainees yet.</p>}
      {list && list.length > 0 && (
        <ol className="participant-list">
          {list.map((p) => (
            <li key={p.id}><Avatar uid={p.uid} name={p.name} photo={Boolean(p.uid)} /> {p.name}{!p.uid && <span className="climb-muted"> · added by organizers</span>}
              {(editor || p.uid === account.uid) && <button type="button" className="link-button" aria-label={`Remove ${p.name}`} onClick={() => run(removeParticipant(p))}>Remove</button>}
            </li>
          ))}
        </ol>
      )}
      {editor && <TraineeSearch taken={(list ?? []).map((p) => p.uid).filter(Boolean)} onAdd={add} />}
      {error && <p role="alert">{error}</p>}
    </div></section>
  );
}

// A training session's participants: names for MMS members and admins; others see the Going count only.
export default function TrainingParticipants({ eventId, version = '' }: { eventId: string; version?: string }) {
  const state = useAccount();
  if (state.status !== 'signedIn' || !sees(state.account)) return null;
  return <Roster account={state.account} eventId={eventId} version={version} />;
}
