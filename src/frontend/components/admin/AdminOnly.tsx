import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../PageHero';
import { readOnlyMessage, writesEnabled } from '../../services/firebaseEnv';
import { useAccount } from '../../services/useAccount';
import type { Account } from '../../services/auth';

// An admin page's hero and sign-in check. UI guard only; the Firestore rules decide what an admin may write.
export default function AdminOnly({ title, intro, children, allow = (a) => a.role === 'admin', denied }: { title: string; intro: string; children: ReactNode; allow?: (account: Account) => boolean; denied?: string }) {
  const state = useAccount();
  let body: ReactNode;
  if (state.status === 'signedIn' && allow(state.account)) body = <>{!writesEnabled && <p className="preview-banner" role="note">{readOnlyMessage}</p>}{children}</>;
  else if (state.status === 'signedIn') body = <p>Signed in as {state.account.email}, but {denied ?? 'not an admin. Ask an admin to give you the role under Accounts and roles.'}</p>;
  else if (state.status === 'loading') body = <p>Checking your sign-in…</p>;
  else if (state.status === 'error') body = <p role="alert">Couldn&apos;t load your account: {state.error}</p>;
  else if (state.status === 'unconfigured') body = <p>Sign-in isn&apos;t set up on this copy of the site yet.</p>;
  else body = <p><Link to="/account/sign-in">Sign in</Link> to manage site content.</p>;
  return (
    <>
      <PageHero compact eyebrow="Admin" title={title} intro={intro} image="/images/page-surveys.webp" />
      <main>
        <section className="section">
          <div className="shell">{body}</div>
        </section>
      </main>
    </>
  );
}
