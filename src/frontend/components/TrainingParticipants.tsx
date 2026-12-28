import Avatar from './Avatar';
import ProfileButton from './members/ProfileButton';
import { useCallback, useEffect, useState } from 'react';
import { rightsFor } from '../data/contentRights';
import { samePerson, type EventOfficer } from '../data/eventPage';
import type { Account } from '../services/auth';
import { addParticipant, loadParticipants, loadStaffAttended, removeParticipant, setStaffAttended, type Participant } from '../services/eventParticipants';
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

// Credit needs an account: a typed name can't be ticked.
function StaffTick({ person, on, editor, onTick }: { person: EventOfficer; on: boolean; editor: boolean; onTick: (uid: string, on: boolean) => void }) {
  if (!editor) return on ? <span className="trainee-badge is-done">✓ Attended</span> : null;
  if (!person.uid) return <span className="climb-muted">(link an account to tick)</span>;
  return <label className="participant-attended"><input type="checkbox" checked={on} onChange={(e) => onTick(person.uid, e.target.checked)} /> Attended</label>;
}

// Also on the trainee list, but the tick is here (made before they were added), or that entry has no account to credit.
const needsOwnTick = (p: EventOfficer, list: Participant[], attended: string[]) =>
  Boolean(p.uid) && (attended.includes(p.uid) || !list.some((t) => t.uid === p.uid));

// From the event's own officer and speaker lists; someone also listed as a trainee normally shows once, there.
function Staff({ people, attended, editor, onTick }: { people: EventOfficer[]; attended: string[]; editor: boolean; onTick: (uid: string, on: boolean) => void }) {
  if (!people.length) return null;
  return (
    <>
      <h3>Officers and speakers ({people.length})</h3>
      <ul className="participant-list">
        {people.map((p) => (
          <li key={p.uid || p.name}><Avatar uid={p.uid} name={p.name} photo={Boolean(p.uid)} /> {p.uid ? <ProfileButton uid={p.uid} name={p.name} here={{ role: p.role }} /> : p.name}<span className="climb-muted"> · {p.role}</span>
            {' '}<StaffTick person={p} on={attended.includes(p.uid)} editor={editor} onTick={onTick} />
          </li>
        ))}
      </ul>
    </>
  );
}

const WORDS = { training: { title: 'Trainees', noun: 'trainees', role: 'Trainee' }, outreach: { title: 'Volunteers', noun: 'volunteers', role: 'Volunteer' } };

// No count until the list loads.
const sized = (label: string, list: Participant[] | null, extra = 0) => (list ? `${label} (${list.length + extra})` : label);

function Roster({ account, eventId, outreach, staff }: { account: Account; eventId: string; outreach: boolean; staff: EventOfficer[] }) {
  const w = WORDS[outreach ? 'outreach' : 'training'];
  const [list, setList] = useState<Participant[] | null>(null);
  const [staffAttended, setStaff] = useState<string[]>([]);
  const [error, setError] = useState('');
  const editor = edits(account);
  const reload = useCallback(() => Promise.all([
    loadParticipants(eventId).then(setList),
    outreach ? undefined : loadStaffAttended(eventId).then(setStaff),
  ]).catch(() => setError('Could not load the list.')), [eventId, outreach]);
  useEffect(() => { void reload(); }, [reload]);
  const run = (job: Promise<unknown>) => { setError(''); job.then(reload, () => setError('Could not save. Try again.')); };
  const add = (name: string, uid: string) => {
    setError('');
    return addParticipant(eventId, name, account.uid, uid).then(() => { void reload(); return true; }, () => { setError('Could not save. Try again.'); return false; });
  };
  const others = staff.filter((p) => !list?.some((t) => samePerson(t, p)));
  const shown = staff.filter((p) => others.includes(p) || needsOwnTick(p, list ?? [], staffAttended));
  return (
    <section className="section page-section" id="trainees"><div className="shell">
      <div className="eyebrow">Participants</div>
      <h2>{sized(outreach ? w.title : 'Participants', list, others.length)}.</h2>
      <p className="climb-muted">Organizers add {w.noun}{editor ? ': search for an account or add a name below, then tick Attended' : ''}. Only MMS members see the names.</p>
      {list && <Staff people={shown} attended={staffAttended} editor={editor} onTick={(uid, on) => run(setStaffAttended(eventId, uid, account.uid, on))} />}
      {!outreach && <h3>{sized(w.title, list)}</h3>}
      {list === null ? !error && <p role="status">Loading…</p> : <List list={list} editor={editor} run={run} role={w.role} empty={`No ${w.noun} yet.`} />}
      {editor && <TraineeSearch taken={(list ?? []).map((p) => p.uid).filter(Boolean)} onAdd={add} />}
      {error && <p role="alert">{error}</p>}
    </div></section>
  );
}

const NO_STAFF: EventOfficer[] = [];

// A training session's or outreach's participants and who attended: names for MMS members and admins; editors tick attendance.
export default function TrainingParticipants({ eventId, outreach = false, staff = NO_STAFF }: { eventId: string; outreach?: boolean; staff?: EventOfficer[] }) {
  const state = useAccount();
  if (state.status !== 'signedIn' || !sees(state.account)) return null;
  return <Roster account={state.account} eventId={eventId} outreach={outreach} staff={staff} />;
}
