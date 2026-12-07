import type { ReactNode } from 'react';
import type { Account } from '../services/auth';
import { useAccount } from '../services/useAccount';
import SignInForm from './SignInForm';

interface Person { role: string; groups: readonly string[] }

// Internal pages: signed-out visitors and guest accounts see a notice, never the content.
export default function AccountGate({ allow, what, who, children }: { allow: (p: Person) => boolean; what: string; who: string; children: (account: Account) => ReactNode }) {
  const state = useAccount();
  if (state.status === 'loading') return <p role="status">Checking your sign-in…</p>;
  if (state.status !== 'signedIn') return <><p>Sign in to see {what}.</p>{state.status === 'signedOut' && <SignInForm />}</>;
  if (!allow({ role: state.account.role, groups: state.account.groups ?? [] })) return <p>Your account doesn’t have access to {what}. It is for {who}; ask an admin if you should be added.</p>;
  return children(state.account);
}
