import { useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import ConfirmForm from './ConfirmForm';
import Modal from './Modal';

const alone = (action: () => Promise<void>) => action().catch(() => undefined); // the dialog shows the reason

// A button that asks first in a pop-up. The dialog is placed outside the page's own forms, so it works inside them too.
// `run`: the page's one-at-a-time runner, when it has one.
export default function ConfirmButton({ label, title, confirm, keep, name, className = 'chip', disabled, action, run = alone, children }: {
  label: string; title: string; confirm: string; keep?: string; name?: string; className?: string; disabled?: boolean;
  action: () => Promise<void>; run?: (a: () => Promise<void>) => unknown; children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false); // Close waits, so a failure is always seen
  const close = () => setOpen(false);
  const act = async () => {
    setWorking(true);
    try { await action(); } finally { setWorking(false); }
  };
  return (
    <>
      <button type="button" className={className} aria-label={name} disabled={disabled} onClick={() => setOpen(true)}>{label}</button>
      {open && createPortal(<Modal narrow title={title} onClose={close} busy={working}><ConfirmForm label={confirm} keep={keep} run={run} action={act} close={close}>{children}</ConfirmForm></Modal>, document.body)}
    </>
  );
}
