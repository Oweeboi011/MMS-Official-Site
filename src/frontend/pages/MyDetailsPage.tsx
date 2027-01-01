import { useEffect, useState } from 'react';
import AccountTabs from '../components/AccountTabs';
import DetailsForm from '../components/DetailsForm';
import DownloadMyData from '../components/DownloadMyData';
import GearIHold from '../components/GearIHold';
import MyTasks from '../components/tasks/MyTasks';
import PageHero from '../components/PageHero';
import MemberRecord from '../components/MemberRecord';
import ProfilePhoto from '../components/ProfilePhoto';
import PublicPhotoToggle from '../components/PublicPhotoToggle';
import SignInForm from '../components/SignInForm';
import { REGISTRATION_FIELDS, missingRegistration, type Details } from '../data/memberDetails';
import { missingAccountDetails, NO_MEMBERSHIP } from '../data/membership';
import type { MyClimb } from '../data/myClimbs';
import type { Account } from '../services/auth';
import { myRegistrations } from '../services/registrations';
import { useAccount } from '../services/useAccount';

function Record({ account }: { account: Account }) {
  const [rows, setRows] = useState<MyClimb[] | null>(null);
  useEffect(() => { myRegistrations(account.uid).then(setRows, () => setRows([])); }, [account.uid]);
  return <section className="register-section aside-card" aria-labelledby="my-record"><h2 id="my-record">Your MMS record</h2><MemberRecord role={account.role} groups={account.groups ?? []} membership={account.membership} rows={rows} /></section>;
}

// Who you are on the site: photo, name and email.
function Identity({ account, details }: { account: Account; details: Details | null }) {
  const name = details?.fullName.trim() || account.profileName;
  return (
    <section className="aside-card is-primary" aria-label="Your photo and account">
      {name && <p className="profile-headline">{name}</p>}
      <p className="profile-email climb-muted">{account.email}</p>
      <ProfilePhoto uid={account.uid} />
      <PublicPhotoToggle uid={account.uid} />
    </section>
  );
}

// What a climb registration still needs; each item jumps to its field.
function Readiness({ account, details }: { account: Account; details: Details }) {
  const missing = missingRegistration(details);
  const toVerify = missingAccountDetails(account.profileName ?? '', account.email, account.membership ?? NO_MEMBERSHIP);
  const total = REGISTRATION_FIELDS.length;
  return (
    <section className="aside-card" aria-labelledby="ready-title">
      <h2 id="ready-title">Ready to register?</h2>
      <p className="editor-rail-head">{missing.length ? `${total - missing.length} of ${total} details filled` : 'Yes: every detail a climb registration needs is filled.'}<progress max={total} value={total - missing.length} aria-label="Details filled" /></p>
      {missing.length > 0 && <><p>Still needed to join a climb:</p><ul className="plain-list">{missing.map(([key, label]) => <li key={key}><a href={`#d-${key}`}>{label}</a></li>)}</ul></>}
      {toVerify.length > 0 && <p className="climb-muted">For an MMS admin to confirm: {toVerify.join(', ')}.</p>}
    </section>
  );
}

function Profile({ account }: { account: Account }) {
  const [details, setDetails] = useState<Details | null>(null);
  return (
    <div className="climb-layout">
      <div className="climb-aside">
        <Identity account={account} details={details} />
        {details && <Readiness account={account} details={details} />}
      </div>
      <div className="climb-main">
        <p className="climb-muted">Only you and the officers running your climbs can see these details.</p>
        <DetailsForm uid={account.uid} onDetails={setDetails} />
        <Record account={account} /><MyTasks account={account} /><GearIHold /><DownloadMyData uid={account.uid} />
      </div>
    </div>
  );
}

// #78: your contact, emergency and health details, plus optional batch and tribe (memberDetails, private).
export default function MyDetailsPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') body = <Profile key={state.account.uid} account={state.account} />;
  else if (state.status !== 'loading') body = <><p>Sign in to edit your details.</p><SignInForm /></>;
  return (
    <>
      <PageHero compact eyebrow="Account" title="Profile" intro="Your photo, contact, emergency and health details, and your MMS profile." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell"><AccountTabs />{body}</div></section></main>
    </>
  );
}
