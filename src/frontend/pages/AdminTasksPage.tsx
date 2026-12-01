import PageHero from '../components/PageHero';
import { AdminGate } from '../components/admin/RegistrationTable';
import TaskWorkspace from '../components/tasks/TaskWorkspace';

// Admin task board: the committee task tracker as a board (columns by status, lanes by person or committee) with the
// task opening in a panel beside it. The same tasks as /account/tasks, which stays for officers who are not admins.
export default function AdminTasksPage() {
  return (
    <>
      <PageHero compact crumb={{ to: '/admin', label: 'Admin' }} eyebrow="Admin" title="Task board" intro="Everyone’s committee tasks on one board: drag cards between columns, group by person, open a task beside the board." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell">
        <AdminGate>{(account) => <TaskWorkspace key={account.uid} account={account} scope="admin" firstMode="board" panel ownersFrom="accounts" />}</AdminGate>
      </div></section></main>
    </>
  );
}
