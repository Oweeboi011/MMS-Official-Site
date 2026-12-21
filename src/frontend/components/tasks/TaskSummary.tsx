import { overdueByOwner, summaryOf } from '../../data/taskExtras';
import { STATUSES, type Task } from '../../data/tasks';
import DataTable from '../DataTable';

// Counts per committee across every task, whatever the filters show.
export default function TaskSummary({ tasks, today }: { tasks: Task[]; today: string }) {
  const late = overdueByOwner(tasks, today);
  return (
    <>
    <DataTable caption="Summary by committee" head={['Committee', ...STATUSES.map(([, label]) => label), 'Overdue', 'Due this week']} num={[...STATUSES.map(([, label]) => label), 'Overdue', 'Due this week']}>
      {summaryOf(tasks, today).map((s) => (
        <tr key={s.committee}>
          <th scope="row">{s.label}</th>
          {STATUSES.map(([key]) => <td key={key} className="num">{s.counts[key]}</td>)}
          <td className="num">{s.overdue}</td>
          <td className="num">{s.dueSoon}</td>
        </tr>
      ))}
    </DataTable>
    {late.length > 0 && <p className="climb-muted">Overdue by owner: {late.map(([name, n]) => `${name} ${n}`).join(' · ')}</p>}
    </>
  );
}
