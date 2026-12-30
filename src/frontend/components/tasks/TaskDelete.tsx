import type { Task } from '../../data/tasks';
import ConfirmButton from '../ConfirmButton';

export default function TaskDelete({ task, label, busy, onDelete }: { task: Task; label: string; busy: boolean; onDelete: (t: Task) => void }) {
  return (
    <ConfirmButton label={label} title={`Delete ${task.title}?`} confirm="Yes, delete" keep="Keep it" disabled={busy} action={async () => onDelete(task)}>
      <p>The task is removed for everyone. You get a few seconds to undo it.</p>
    </ConfirmButton>
  );
}
