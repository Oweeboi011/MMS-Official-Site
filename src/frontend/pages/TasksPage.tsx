import AccountTabs from '../components/AccountTabs';
import PageHero from '../components/PageHero';
import SignInForm from '../components/SignInForm';
import TaskWorkspace from '../components/tasks/TaskWorkspace';
import { canUseTasks } from '../data/tasks';
import { useAccount } from '../services/useAccount';

// ADR 0012: ExeCom, TCom and BOT members and admins track committee tasks here.
export default function TasksPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') {
    body = canUseTasks({ role: state.account.role, groups: state.account.groups ?? [] })
      ? <TaskWorkspace key={state.account.uid} account={state.account} scope="account" firstMode="table" panel={false} ownersFrom="groups" />
      : <p>Your account doesn’t have access to the task tracker. Ask an admin to add you to BOT, ExeCom or TCom.</p>;
  } else if (state.status !== 'loading') body = <><p>Sign in to see the committee tasks.</p><SignInForm /></>;
  return (
    <>
      <PageHero compact eyebrow="Account" title="Committee tasks" intro="What ExeCom and TCom are working on, and when it is due." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell register-shell"><AccountTabs />{body}</div></section></main>
    </>
  );
}
