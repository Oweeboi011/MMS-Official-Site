import { useCallback, useEffect, useState, type KeyboardEvent } from 'react';
import type { Account } from '../../services/auth';
import { addComment, loadComments, removeComment, type TaskComment } from '../../services/tasks';
import { manilaStamp } from '../../lib/manila';
import ConfirmButton from '../ConfirmButton';

const when = (ms: number) => manilaStamp(ms);

// Tasks #11: talk about a task where it lives. Sits inside the task form, so Enter posts instead of saving the task.
export default function TaskComments({ taskId, account }: { taskId: string; account: Account }) {
  const [list, setList] = useState<TaskComment[]>([]);
  const [text, setText] = useState('');
  const [state, setState] = useState({ busy: false, error: '' });
  const reload = useCallback(() => loadComments(taskId).then(setList, () => setList([])), [taskId]);
  useEffect(() => { void reload(); }, [reload]);
  const act = (work: () => Promise<void>) => {
    setState({ busy: true, error: '' });
    work().then(() => reload()).then(() => setState({ busy: false, error: '' }), (e: Error) => setState({ busy: false, error: `Not saved: ${e.message}` }));
  };
  const post = () => { if (text.trim()) act(async () => { await addComment(account, taskId, text); setText(''); }); };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); post(); } };
  return (
    <section aria-label="Comments" className="task-full">
      <h2>Comments</h2>
      {list.length === 0 && <p className="climb-muted">No comments yet.</p>}
      <ul>
        {list.map((c) => (
          <li key={c.id}>
            <strong>{c.byName}</strong> <small className="climb-muted">{when(c.at)}</small>: {c.text}
            {(c.byUid === account.uid || account.role === 'admin') && <> <ConfirmButton className="link-button" label="Remove" title="Remove this comment?" confirm="Remove comment" disabled={state.busy} action={async () => { await removeComment(taskId, c.id); await reload(); }}><p>“{c.text}”</p></ConfirmButton></>}
          </li>
        ))}
      </ul>
      <div className="editor-field"><label htmlFor="tk-comment">Add a comment</label><textarea id="tk-comment" maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} /></div>
      <button type="button" className="chip" disabled={state.busy || !text.trim()} onClick={post}>Post comment</button>
      {state.error && <p role="alert" className="field-error">{state.error}</p>}
    </section>
  );
}
