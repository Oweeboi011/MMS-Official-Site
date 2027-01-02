import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import PageHero from '../components/PageHero';
import SignInForm from '../components/SignInForm';
import VerifyEmailBanner from '../components/VerifyEmailBanner';
import GuestsEditor from '../components/GuestsEditor';
import FeeBreakdown from '../components/register/FeeBreakdown';
import PayNow from '../components/register/PayNow';
import RegisterFields from '../components/register/RegisterFields';
import WaiverConsent from '../components/register/WaiverConsent';
import type { ClimbDetail } from '../data/climbDetail';
import { manilaDay } from '../lib/manila';
import { initialForm, prefillForm, validateRegistration, type FormErrors, type RegistrationForm } from '../data/registration';
import { climbTrail } from '../data/breadcrumbs';
import { isTraining } from '../data/climbs';
import { staffOf } from '../data/feeEngine';
import { myCommittees } from '../data/regEdit';
import { SITE_ORIGIN } from '../lib/siteUrl';
import type { Account } from '../services/auth';
import { registrationEnabled, writesEnabled } from '../services/firebaseEnv';
import { savedForRegistration } from '../services/memberDetails';
import { hasRegistered, register } from '../services/registrations';
import { useAccount } from '../services/useAccount';
import { useClimb, useClimbAddress } from '../services/useClimb';
import NotifyMe from '../components/NotifyMe';
import TravelQuestion from '../components/TravelQuestion';
import { asksTravel, travelExtras } from '../data/travel';
import PrivateTrainingFees from '../components/PrivateTrainingFees';

const HERO_IMAGE = '/images/page-open-climbs.webp';

function Shell({ climb, children }: { climb?: ClimbDetail; children: ReactNode }) {
  return (
    <>
      <PageHero compact trail={climb ? [...climbTrail(isTraining(climb)), { to: `/climbs/${climb.id}`, label: climb.title }] : climbTrail(false)} here="Register" eyebrow="Register" title={climb?.title ?? 'Climb registration'} intro={climb ? [climb.dates, climb.location].filter(Boolean).join(' · ') : ''} image={HERO_IMAGE} />
      <main><section className="section page-section"><div className="shell register-shell">{children}</div></section></main>
    </>
  );
}

const climbLink = (id: string) => <Link className="btn" to={`/climbs/${id}`}>Back to the climb</Link>;

// undefined = checking; 'error' never grants access to the registration form.
function useAlreadyRegistered(climbId: string, uid: string | null, attempt: number) {
  const [state, setState] = useState<{ key: string; value: boolean | 'error' } | null>(null);
  const key = `${climbId}|${uid}|${attempt}`;
  useEffect(() => {
    if (!uid) return undefined;
    let live = true;
    hasRegistered(climbId, uid).then((value) => { if (live) setState({ key, value }); }, () => { if (live) setState({ key, value: 'error' }); });
    return () => { live = false; };
  }, [climbId, uid, key]);
  return state?.key === key ? state.value : undefined;
}

function registrationPricing(form: RegistrationForm, account: Account, membersOnly: boolean) {
  const canJoinAsMember = membersOnly || account.membership?.accountType === 'member';
  const memberType = membersOnly || (canJoinAsMember && form.memberType === 'member') ? 'member' : 'joiner';
  const registrationForm: RegistrationForm = { ...form, memberType };
  return { canJoinAsMember, registrationForm };
}

function Registered({ climb, account, regId }: { climb: ClimbDetail; account: Account; regId: string }) {
  return (
    <div>
      <h2>You’re registered.</h2>
      <p role="status">Your slot is pending until the climb officers confirm it and your payment. A confirmation email is on its way to {account.email}.</p>
      {regId && <PayNow id={regId} climb={climb} uid={account.uid} />}
      <Link className="btn" to="/account/climbs">My climbs</Link> {climbLink(climb.id ?? '')}
    </div>
  );
}

function Form({ climb, account }: { climb: ClimbDetail; account: Account }) {
  const [form, setForm] = useState<RegistrationForm>(initialForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle');
  const [regId, setRegId] = useState('');
  const [message, setMessage] = useState('');
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    let live = true;
    savedForRegistration(account.uid).then((saved) => {
      if (!live) return;
      setForm((f) => prefillForm(f, saved, account.name).form);
      setFilled(prefillForm(initialForm(), saved).filled);
    }, () => undefined); // no saved details (or no connection): a blank form is fine
    return () => { live = false; };
  }, [account.uid, account.name]);
  const set = <K extends keyof RegistrationForm>(key: K, value: RegistrationForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };
  const membersOnly = isTraining(climb);
  const { canJoinAsMember, registrationForm } = registrationPricing(form, account, membersOnly);
  const startIso = climb.start ? manilaDay(climb.start) : '';
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = validateRegistration(form, startIso);
    setErrors(found);
    if (Object.keys(found).length) return setMessage(`Please fix ${Object.keys(found).length} item(s) below.`);
    setStatus('saving');
    try {
      setRegId(await register({ id: climb.id ?? '', title: climb.title, dateLabel: climb.dates, location: climb.location }, account, registrationForm, climb.feeItems, membersOnly ? myCommittees(account) : []));
      setStatus('done');
    } catch (err) {
      setStatus('error');
      setMessage(`Not registered: ${(err as Error).message}`);
    }
  };
  if (status === 'done') return <Registered climb={climb} account={account} regId={regId} />;
  const props = { form: registrationForm, errors, set };
  return (
    <form className="register-form" onSubmit={(e) => void submit(e)} noValidate>
      {message && <p className="climb-notice" role="alert">{message}</p>}
      <p className="climb-muted">Signed in as {account.email}. Fields marked * are required.</p>
      {filled && <p className="form-hint" role="note">We filled in your saved account details. Check they’re still right.</p>}
      {climb.slotsLeft !== undefined && climb.slotsLeft < 1 + form.guests.length && <p className="climb-notice" role="note">Not enough slots left for your party: you’ll join the waitlist and move up when slots open.</p>}
      <RegisterFields {...props} membersOnly={membersOnly} canJoinAsMember={canJoinAsMember} />
      {!membersOnly && (
        <fieldset className="register-section">
          <legend>Bringing family?</legend>
          <p className="climb-muted">Add kids or family who climb with you. Each takes a slot and pays per-person fees (young kids may be free). Their birthdate decides that.</p>
          <GuestsEditor guests={form.guests} units={[]} disabled={status === 'saving'} onChange={(g) => set('guests', g)} />
          {errors.guests && <p className="field-error" role="alert">{errors.guests}</p>}
        </fieldset>
      )}
      {asksTravel(membersOnly, climb.feeItems) && <TravelQuestion id="reg-travel" fees={climb.feeItems} value={form.travel} onChange={(travel) => setForm((f) => ({ ...f, travel, extras: travelExtras(f.extras, travel) }))} />}
      <FeeBreakdown {...props} fees={climb.feeItems} startIso={startIso} userId={account.uid} training={membersOnly} committees={myCommittees(account)} staff={membersOnly ? staffOf(climb.officers) : undefined} />
      <WaiverConsent {...props} activity={[climb.title, climb.dates, climb.location].filter(Boolean).join(' · ')} />
      <button type="submit" className="btn btn-primary" disabled={status === 'saving'}>{status === 'saving' ? 'Registering…' : 'Register'}</button>
    </form>
  );
}

function Signed({ climb, account }: { climb: ClimbDetail; account: Account }) {
  const [attempt, setAttempt] = useState(0);
  const already = useAlreadyRegistered(climb.id ?? '', account.uid, attempt);
  if (already === undefined) return <p role="status">Checking your registrations…</p>;
  if (already === 'error') return <><p role="alert">Could not check your registrations. Check your connection and try again.</p><button type="button" className="btn" onClick={() => setAttempt((n) => n + 1)}>Retry registration check</button> {climbLink(climb.id ?? '')}</>;
  if (already) return <><p>You already have a registration for this climb. If it was cancelled or rejected, ask an admin about reinstating it.</p>{climbLink(climb.id ?? '')}</>;
  return isTraining(climb) ? (
    <PrivateTrainingFees id={climb.id ?? ''} uid={account.uid}>{(feeItems) => <Form climb={{ ...climb, feeItems }} account={account} />}</PrivateTrainingFees>
  ) : <Form climb={climb} account={account} />;
}

// Rules verify the intake and attendance when the schedule is read and again when the registration is created.
function SignedGate({ climb, account }: { climb: ClimbDetail; account: Account }) {
  if (isTraining(climb) && account.role !== 'admin' && account.membership?.accountType !== 'member') {
    return <><p>Online Training registration requires an MMS member account. Your account isn’t marked as an MMS member yet. Ask TCom how to apply.</p>{climbLink(climb.id ?? '')}</>;
  }
  return <><VerifyEmailBanner account={account} /><Signed climb={climb} account={account} /></>;
}

const signInText = (climb: ClimbDetail) => (isTraining(climb)
  ? 'Sign in to register. Training climbs are for MMS members only.'
  : 'Sign in or create a free account to register. Guests welcome: no MMS membership needed.');

function Gate({ climb }: { climb: ClimbDetail }) {
  const state = useAccount();
  if (climb.cancelled || climb.over || climb.status !== 'Open') return <><p>Registration for this climb is closed.</p>{climbLink(climb.id ?? '')}</>;
  if (state.status === 'loading') return <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') return <SignedGate climb={climb} account={state.account} />;
  if (state.status === 'error') return <p role="alert">Couldn’t check your sign-in: {state.error}</p>;
  return <><p>{signInText(climb)}</p><SignInForm /></>;
}

export default function RegisterPage() {
  const { id = '' } = useParams();
  const climb = useClimb(id);
  useClimbAddress(climb, id, '/register');
  if (climb === undefined) return <Shell><p role="status">Loading…</p></Shell>;
  if (climb === null) return <Shell><p>This climb isn’t on the schedule.</p><Link className="btn" to="/activities/open-climbs">All open climbs</Link></Shell>;
  if (!writesEnabled) {
    return <Shell climb={climb}><p role="note">This preview is read-only. Registration and Notify me are unavailable here. Continue on the <a href={`${SITE_ORIGIN}/climbs/${encodeURIComponent(id)}/register`}>official MMS site</a>.</p> {climbLink(id)}</Shell>;
  }
  if (!registrationEnabled) { // intake paused: hold a place in line instead (NotifyMe asks signed-out visitors to sign in)
    return <Shell climb={climb}><p>Online registration for this climb opens soon. Press Notify me: officers will contact you when slots open.</p><NotifyMe climb={climb} /> {climbLink(id)}</Shell>;
  }
  return <Shell climb={climb}><Gate climb={climb} /></Shell>;
}
