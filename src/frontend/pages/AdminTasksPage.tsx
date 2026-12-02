import PageHero from '../components/PageHero';
import SignInForm from '../components/SignInForm';
import TaskWorkspace from '../components/tasks/TaskWorkspace';
import { canUseTasks } from '../data/tasks';
import type { Account } from '../services/auth';
import { useAccount } from '../services/useAccount';

// The one Tasksboard (ADR 0012): admins and BOT, ExeCom, TCom members (as the rules allow). Admins get the board and any
// account as owner; other officers the table and group members as owners (listing every account is admin-only).
function Workspace({ account }: { account: Account }) {
  const admin = account.role === 'admin';
  if (!canUseTasks({ role: account.role, groups: account.groups ?? [] })) return <p>Your account doesn’t have access to the task tracker. Ask an admin to add you to BOT, ExeCom or TCom.</p>;
  return <TaskWorkspace key={account.uid} account={account} scope={admin ? 'admin' : 'account'} firstMode={admin ? 'board' : 'table'} ownersFrom={admin ? 'accounts' : 'groups'} />;
}

export default function AdminTasksPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') body = <Workspace account={state.account} />;
  else if (state.status !== 'loading') body = <><p>Sign in to see the committee tasks.</p><SignInForm /></>;
  const admin = state.status === 'signedIn' && state.account.role === 'admin';
  return (
    <>
      <PageHero compact crumb={admin ? { to: '/admin', label: 'Admin' } : undefined} eyebrow="Officers" title="Tasksboard" intro="What ExeCom and TCom are working on, and when it is due." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell">{body}</div></section></main>
    </>
  );
}
