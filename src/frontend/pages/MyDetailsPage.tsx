import { useEffect, useState, type FormEvent } from 'react';
import AccountTabs from '../components/AccountTabs';
import DownloadMyData from '../components/DownloadMyData';
import GearIHold from '../components/GearIHold';
import MyTasks from '../components/tasks/MyTasks';
import PageHero from '../components/PageHero';
import MemberRecord from '../components/MemberRecord';
import ProfilePhoto from '../components/ProfilePhoto';
import PublicPhotoToggle from '../components/PublicPhotoToggle';
import SignInForm from '../components/SignInForm';
import { EMPTY, LEVELS, MAX, REGISTRATION_FIELDS, TRIBES, detailsChanged, missingRegistrationDetails, neededBlank, validate, type Details } from '../data/memberDetails';
import { missingAccountDetails, NO_MEMBERSHIP } from '../data/membership';
import type { MyClimb } from '../data/myClimbs';
import type { Account } from '../services/auth';
import { myDetails, saveMyDetails } from '../services/memberDetails';
import { myRegistrations } from '../services/registrations';
import { useAccount } from '../services/useAccount';

type Text = Exclude<keyof Details, 'experienceLevel' | 'tribe' | 'medicalConditions'>;
const TEXT_FIELDS: [Text, string][] = [
  ['fullName', 'Full name'], ['nickname', 'Nickname'], ['mobile', 'Mobile number'], ['dateOfBirth', 'Date of birth'], ['address', 'Address'],
  ['ecName', 'Emergency contact name'], ['ecMobile', 'Emergency contact mobile'], ['ecRelationship', 'Emergency contact relationship'],
];

function Choice({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: readonly (readonly [string, string])[]; onChange: (v: string) => void }) {
  return (
    <div className="editor-field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Not set</option>
        {options.map(([k, name]) => <option key={k} value={k}>{name}</option>)}
      </select>
    </div>
  );
}

function Record({ account }: { account: Account }) {
  const [rows, setRows] = useState<MyClimb[] | null>(null);
  useEffect(() => { myRegistrations(account.uid).then(setRows, () => setRows([])); }, [account.uid]);
  return <section className="register-section" aria-label="Your MMS record"><MemberRecord role={account.role} groups={account.groups ?? []} membership={account.membership} rows={rows} /></section>;
}

function DetailsWarning({ account, details }: { account: Account; details: Details }) {
  const missingRegistration = missingRegistrationDetails(details);
  const filled = REGISTRATION_FIELDS.length - missingRegistration.length;
  const missingAccount = missingAccountDetails(account.profileName ?? '', account.email, account.membership ?? NO_MEMBERSHIP);
  return (
    <>
      <p className="climb-muted">{missingRegistration.length ? `${filled} of ${REGISTRATION_FIELDS.length} details a climb registration needs are filled.` : 'Ready to register: every detail a climb registration needs is filled.'}</p>
      {missingRegistration.length > 0 && (
        <p className="climb-notice" role="note">
          <strong>Profile incomplete for climb registration:</strong> {missingRegistration.join(', ')}.
          {missingRegistration.some((field) => field.startsWith('emergency contact'))
            ? ' Add an emergency contact so officers can reach someone if needed.'
            : ' Complete the required fields below.'}
        </p>
      )}
      {missingAccount.length > 0 && (
        <p className="climb-notice" role="note">
          <strong>Account details to verify:</strong> {missingAccount.join(', ')}. Ask an MMS admin to confirm account and membership records.
        </p>
      )}
    </>
  );
}

function Form({ account }: { account: Account }) {
  const { uid, email } = account;
  const [d, setD] = useState<Details | null>(null);
  const [saved, setSaved] = useState<Details>(EMPTY);
  const [state, setState] = useState({ busy: false, message: '', ok: false });
  useEffect(() => {
    myDetails(uid).then((v) => { setD(v); setSaved(v); }, (e: Error) => { setD(EMPTY); setState({ busy: false, ok: false, message: `Couldn’t load your saved details: ${e.message}` }); });
  }, [uid]);
  if (!d) return <p role="status">Loading…</p>;
  const set = (k: keyof Details) => (v: string) => { setD({ ...d, [k]: v }); if (state.ok) setState({ busy: false, ok: false, message: '' }); };
  const dirty = detailsChanged(d, saved);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const problem = validate(d);
    if (problem) return setState({ busy: false, ok: false, message: problem });
    setState({ busy: true, ok: false, message: '' });
    try {
      await saveMyDetails(uid, d);
      setSaved(d);
      setState({ busy: false, ok: true, message: 'Saved.' });
    } catch (err) {
      setState({ busy: false, ok: false, message: `Not saved: ${(err as Error).message}` });
    }
  };
  const text = (k: Text) => {
    const label = TEXT_FIELDS.find(([key]) => key === k)?.[1] ?? k;
    return (
      <div className="editor-field">
        <label htmlFor={`d-${k}`}>{label}</label>
        {neededBlank(d, k) && <span className="dupe-tag">Needed to register</span>}
        <input id={`d-${k}`} maxLength={MAX[k]} value={d[k]} onChange={(e) => set(k)(e.target.value)} />
      </div>
    );
  };
  return (
    <form className="register-form" onSubmit={(e) => void save(e)} noValidate>
      <p className="climb-muted">Only you and the officers running your climbs can see this.</p>
      <DetailsWarning account={account} details={d} />
      <fieldset className="register-section"><legend>About you</legend>
        <ProfilePhoto uid={uid} />
        <PublicPhotoToggle uid={uid} />
        {text('fullName')}{text('nickname')}
        <div className="editor-field"><span id="d-email-label">Email</span><p aria-labelledby="d-email-label" className="profile-email">{email}</p></div>
      </fieldset>
      <fieldset className="register-section"><legend>Contact</legend>
        {text('mobile')}{text('dateOfBirth')}{text('address')}
      </fieldset>
      <fieldset className="register-section"><legend>Emergency contact</legend>
        {text('ecName')}{text('ecMobile')}{text('ecRelationship')}
      </fieldset>
      <fieldset className="register-section"><legend>Climbing and health</legend>
        <Choice id="d-level" label="Climbing experience" value={d.experienceLevel} options={LEVELS} onChange={set('experienceLevel')} />
        <div className="editor-field">
          <label htmlFor="d-medical">Medical conditions or allergies</label>
          <textarea id="d-medical" maxLength={MAX.medicalConditions} value={d.medicalConditions} onChange={(e) => set('medicalConditions')(e.target.value)} />
        </div>
      </fieldset>
      <fieldset className="register-section"><legend>MMS profile (optional)</legend>
        <Choice id="d-tribe" label="Sportsfest tribe" value={d.tribe} options={TRIBES} onChange={set('tribe')} />
      </fieldset>
      {state.message && <p role={state.ok ? 'status' : 'alert'} className={state.ok ? 'form-saved' : 'field-error'}>{state.message}</p>}
      <div className="editor-actions">
        <button type="submit" className="btn btn-primary" disabled={state.busy || !dirty}>Save details</button>
        {dirty && <span className="dupe-tag" role="status">Unsaved changes</span>}
      </div>
    </form>
  );
}

// #78: your contact, emergency and health details, plus optional batch and tribe (memberDetails, private).
export default function MyDetailsPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') body = <><Record account={state.account} /><MyTasks account={state.account} /><GearIHold /><Form account={state.account} /><DownloadMyData uid={state.account.uid} /></>;
  else if (state.status !== 'loading') body = <><p>Sign in to edit your details.</p><SignInForm /></>;
  return (
    <>
      <PageHero compact eyebrow="Account" title="Profile" intro="Your photo, contact, emergency and health details, and your MMS profile." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell register-shell"><AccountTabs />{body}</div></section></main>
    </>
  );
}
