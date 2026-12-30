import Avatar from './Avatar';
import ConfirmForm from './ConfirmForm';
import DataTable from './DataTable';
import ModalButton from './ModalButton';
import PaymentDue, { PaymentNote, usePaymentDues, type Dues } from './PaymentDue';
import ProfileButton, { MemberSummary } from './members/ProfileButton';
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

// Avatar and name (opening the profile when there is an account), as the row's header.
function Person({ uid, name, role }: { uid: string; name: string; role: string }) {
  return (
    <th scope="row">
      <Avatar uid={uid} name={name} photo={Boolean(uid)} /> {uid ? <ProfileButton uid={uid} name={name} here={{ role }} /> : <span className="profile-button">{name}<MemberSummary uid="" name={name} /></span>}
    </th>
  );
}

function Tick({ name, on, editor, onTick }: { name: string; on: boolean; editor: boolean; onTick: (on: boolean) => void }) {
  if (!editor) return on ? <span className="trainee-badge is-done">✓ Yes</span> : null;
  return <input type="checkbox" aria-label={`Attended: ${name}`} checked={on} onChange={(e) => onTick(e.target.checked)} />;
}

function List({ list, dues, editor, run, reload, title, role, empty }: { list: Participant[]; dues: Dues; editor: boolean; run: (job: Promise<unknown>) => void; reload: () => Promise<unknown>; title: string; role: string; empty: string }) {
  const [removing, setRemoving] = useState(false); // keeps the dialog open until the result is known
  const remove = (job: () => Promise<void>) => { setRemoving(true); return job().then(reload, () => undefined).finally(() => setRemoving(false)); };
  if (!list.length) return <p>{empty}</p>;
  const attended = list.filter((p) => p.attended).length;
  return (
    <>
      <p role="status"><span className="trainee-badge is-done">✓ {attended} attended</span> <span className="trainee-badge">{list.length - attended} not marked</span></p>
      <DataTable caption={title} className="participant-table" head={['Name', 'Account', ...(Array.isArray(dues) ? ['Payment'] : []), 'Attended', ...(editor ? ['Action'] : [])]}>
        {list.map((p) => (
          <tr key={p.id}>
            <Person uid={p.uid} name={p.name} role={role} />
            <td>{p.uid ? 'Linked' : 'Added by organizers'}</td>
            {Array.isArray(dues) && <td><PaymentDue uid={p.uid} dues={dues} /></td>}
            <td><Tick name={p.name} on={p.attended} editor={editor} onTick={(on) => run(setAttended(p.id, on))} /></td>
            {editor && <td><ModalButton label="Remove" name={`Remove ${p.name}`} title={`Remove ${p.name}?`} busy={removing}>{(close) => (
              <ConfirmForm label="Remove" busy={removing} run={remove} action={() => removeParticipant(p)} close={close}>
                <p>{p.name} comes off this list{p.attended ? ', and their attendance here is lost' : ''}. You can add them again.</p>
              </ConfirmForm>
            )}</ModalButton></td>}
          </tr>
        ))}
      </DataTable>
    </>
  );
}

// Also on the trainee list, but the tick is here (made before they were added), or that entry has no account to credit.
const needsOwnTick = (p: EventOfficer, list: Participant[], attended: string[]) =>
  Boolean(p.uid) && (attended.includes(p.uid) || !list.some((t) => t.uid === p.uid));

// From the event's own officer and speaker lists; someone also listed as a trainee normally shows once, there.
function Staff({ people, dues, attended, editor, onTick }: { people: EventOfficer[]; dues: Dues; attended: string[]; editor: boolean; onTick: (uid: string, on: boolean) => void }) {
  if (!people.length) return null;
  return (
    <>
      <h3>Officers and speakers ({people.length})</h3>
      <DataTable caption="Officers and speakers" className="participant-table" head={['Name', 'Role', ...(Array.isArray(dues) ? ['Payment'] : []), 'Attended']}>
        {people.map((p) => (
          <tr key={p.uid || p.name}>
            <Person uid={p.uid} name={p.name} role={p.role} />
            <td>{p.role}</td>
            {Array.isArray(dues) && <td><PaymentDue uid={p.uid} dues={dues} /></td>}
            {/* Credit needs an account: a typed name can't be ticked. */}
            <td>{editor && !p.uid ? <span className="climb-muted">Link an account to tick</span> : <Tick name={p.name} on={attended.includes(p.uid)} editor={editor} onTick={(on) => onTick(p.uid, on)} />}</td>
          </tr>
        ))}
      </DataTable>
    </>
  );
}

const WORDS = { training: { title: 'Trainees', noun: 'trainees', role: 'Trainee' }, outreach: { title: 'Volunteers', noun: 'volunteers', role: 'Volunteer' } };

// No count until the list loads.
const sized = (label: string, list: Participant[] | null, extra = 0) => (list ? `${label} (${list.length + extra})` : label);

function Roster({ account, eventId, outreach, staff, recordId }: { account: Account; eventId: string; outreach: boolean; staff: EventOfficer[]; recordId?: string }) {
  const w = WORDS[outreach ? 'outreach' : 'training'];
  const [list, setList] = useState<Participant[] | null>(null);
  const [staffAttended, setStaff] = useState<string[]>([]);
  const [error, setError] = useState('');
  const editor = edits(account);
  const dues = usePaymentDues(recordId, account);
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
    <section className="section page-section no-print" id="trainees"><div className="shell">
      <div className="eyebrow">Participants</div>
      <h2>{sized(outreach ? w.title : 'Participants', list, others.length)}.</h2>
      <p className="climb-muted">Organizers add {w.noun}{editor ? ': search for an account or add a name below, then tick Attended' : ''}. Only MMS members see the names.</p>
      <PaymentNote dues={dues} />
      {list && <Staff people={shown} dues={dues} attended={staffAttended} editor={editor} onTick={(uid, on) => run(setStaffAttended(eventId, uid, account.uid, on))} />}
      {!outreach && <h3>{sized(w.title, list)}</h3>}
      {list === null ? !error && <p role="status">Loading…</p> : <List list={list} dues={dues} editor={editor} run={run} reload={reload} title={w.title} role={w.role} empty={`No ${w.noun} yet.`} />}
      {editor && <TraineeSearch taken={(list ?? []).map((p) => p.uid).filter(Boolean)} onAdd={add} />}
      {error && <p role="alert">{error}</p>}
    </div></section>
  );
}

const NO_STAFF: EventOfficer[] = [];

// A training session's or outreach's participants and who attended: names for MMS members and admins; editors tick attendance.
export default function TrainingParticipants({ eventId, outreach = false, staff = NO_STAFF, recordId }: { eventId: string; outreach?: boolean; staff?: EventOfficer[]; recordId?: string }) {
  const state = useAccount();
  if (state.status !== 'signedIn' || !sees(state.account)) return null;
  return <Roster account={state.account} eventId={eventId} outreach={outreach} staff={staff} recordId={recordId} />;
}
