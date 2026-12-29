import { useState, type FormEvent, type ReactNode } from 'react';

// The body of a confirm dialog (inside Modal or ModalButton): what happens, then act or back out.
// The page's run() reports failures behind the dialog, so the reason is shown here too and the dialog stays open.
export default function ConfirmForm({ label, keep = 'Cancel', ready = true, busy, run, action, close, children }: {
  label: string; keep?: string; ready?: boolean; busy: boolean; run: (a: () => Promise<void>) => unknown; action: () => Promise<void>; close: () => void; children: ReactNode;
}) {
  const [error, setError] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy || !ready) return;
    setError('');
    void run(async () => {
      try { await action(); } catch (err) { setError(`Not done: ${(err as Error).message}`); throw err; }
      close();
    });
  };
  return (
    <form className="register-form" onSubmit={submit} noValidate>
      {children}
      {error && <p role="alert" className="field-error">{error}</p>}
      <div className="editor-actions">
        <button type="submit" className="btn btn-dark" disabled={busy || !ready}>{label}</button>
        <button type="button" className="btn" disabled={busy} onClick={close}>{keep}</button>
      </div>
    </form>
  );
}
