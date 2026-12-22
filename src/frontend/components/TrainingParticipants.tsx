import Avatar from './Avatar';
import ProfileButton from './members/ProfileButton';
import { useCallback, useEffect, useState } from 'react';
import { rightsFor } from '../data/contentRights';
import type { Account } from '../services/auth';
import { addParticipant, loadParticipants, removeParticipant, type Participant } from '../services/eventParticipants';
import { setAttended } from '../services/traineeTracker';
import { useAccount } from '../services/useAccount';
import TraineeSearch from './TraineeSearch';

const sees = (a: Account) => a.role === 'admin' || a.membership?.accountType === 'member';
const edits = (a: Account) => rightsFor({ role: a.role, groups: a.groups ?? [] }, 'calendar').submit;

function List({ list, editor, run, role, empty }: { list: Participant[]; editor: boolean; run: (job: Promise<unknown>) => void; role: string; empty: string }) {
  if (!list.length) return <p>{empty}</p>;
  const attended = list.filter((p) => p.attended).length;
  return (
    <>
      <p role="status"><span className="trainee-badge is-done">✓ {attended} attended</span> <span className="trainee-badge">{list.length - attended} not marked</span></p>
      <ol className="participant-list">
          {list.map((p) => (
            <li key={p.id}><Avatar uid={p.uid} name={p.name} photo={Boolean(p.uid)} /> {p.uid ? <ProfileButton uid={p.uid} name={p.name} here={{ role }} /> : p.name}{!p.uid && <span className="climb-muted"> · added by organizers</span>}
              {' '}{editor
                ? <label className="participant-attended"><input type="checkbox" checked={p.attended} onChange={(e) => run(setAttended(p.id, e.target.checked))} /> Attended</label>
                : p.attended && <span className="trainee-badge is-done">✓ Attended</span>}
              {editor && <button type="button" className="link-button" aria-label={`Remove ${p.name}`} onClick={() => run(removeParticipant(p))}>Remove</button>}
            </li>
          ))}
      </ol>
    </>
  );
}

const WORDS = { training: { title: 'Trainees', noun: 'trainees', role: 'Trainee' }, outreach: { title: 'Volunteers', noun: 'volunteers', role: 'Volunteer' } };

function Roster({ account, eventId, outreach }: { account: Account; eventId: string; outreach: boolean }) {
  const w = WORDS[outreach ? 'outreach' : 'training'];
  const [list, setList] = useState<Participant[] | null>(null);
  const [error, setError] = useState('');
  const editor = edits(account);
  const reload = useCallback(() => loadParticipants(eventId).then(setList, () => setError('Could not load the list.')), [eventId]);
  useEffect(() => { void reload(); }, [reload]);
  const run = (job: Promise<unknown>) => { setError(''); job.then(reload, () => setError('Could not save. Try again.')); };
  const add = (name: string, uid: string) => {
    setError('');
    return addParticipant(eventId, name, account.uid, uid).then(() => { void reload(); return true; }, () => { setError('Could not save. Try again.'); return false; });
  };
  return (
    <section className="section page-section" id="trainees"><div className="shell">
      <div className="eyebrow">Participants</div>
      <h2>{w.title}{list ? ` (${list.length})` : ''}.</h2>
      <p className="climb-muted">Organizers add {w.noun}{editor ? ': search for an account or add a name below, then tick Attended' : ''}. Only MMS members see the names.</p>
      {list === null ? !error && <p role="status">Loading…</p> : <List list={list} editor={editor} run={run} role={w.role} empty={`No ${w.noun} yet.`} />}
      {editor && <TraineeSearch taken={(list ?? []).map((p) => p.uid).filter(Boolean)} onAdd={add} />}
      {error && <p role="alert">{error}</p>}
    </div></section>
  );
}

// A training session's or outreach's participants and who attended: names for MMS members and admins; editors tick attendance.
export default function TrainingParticipants({ eventId, outreach = false }: { eventId: string; outreach?: boolean }) {
  const state = useAccount();
  if (state.status !== 'signedIn' || !sees(state.account)) return null;
  return <Roster account={state.account} eventId={eventId} outreach={outreach} />;
}
