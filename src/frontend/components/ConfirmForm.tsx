import { useState, type FormEvent, type ReactNode } from 'react';

const notDone = (why: string) => (/^Not /.test(why) ? why : `Not done: ${why}`); // some pages already say "Not deleted: …"

// The body of a confirm dialog (inside Modal or ModalButton): what happens, then act or back out.
// The page's run() reports failures behind the dialog, so the reason is shown here too and the dialog stays open.
export default function ConfirmForm({ label, keep = 'Cancel', ready = true, busy = false, run, action, close, children }: {
  label: string; keep?: string; ready?: boolean; busy?: boolean; run: (a: () => Promise<void>) => unknown; action: () => Promise<void>; close: () => void; children: ReactNode;
}) {
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false); // not every page passes a busy flag
  const locked = busy || working;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation(); // React passes a dialog's submit on to the form that opened it
    if (locked || !ready) return;
    setError('');
    setWorking(true);
    void run(async () => {
      try { await action(); } catch (err) { setError(notDone((err as Error).message)); setWorking(false); throw err; }
      close();
    });
  };
  return (
    <form className="register-form" onSubmit={submit} noValidate>
      {children}
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="editor-actions">
        <button type="submit" className="btn btn-dark" disabled={locked || !ready}>{label}</button>
        <button type="button" className="btn" disabled={locked} onClick={close}>{keep}</button>
      </div>
    </form>
  );
}
