import { useState, type ReactNode } from 'react';
import Modal from './Modal';

// A chip that opens its form or viewer in a modal; children get `close` to call when the work is done.
// `name`: what a screen reader hears when the label alone is ambiguous (Remove Ana). `show={false}` hides the chip but keeps an open modal (a save can change what the row offers mid-retry).
export default function ModalButton({ label, title, name, disabled, busy, wide, show = true, children }: {
  label: string; title: string; name?: string; disabled?: boolean; busy?: boolean; wide?: boolean; show?: boolean; children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      {show && <button type="button" className="chip" aria-label={name} disabled={disabled} onClick={() => setOpen(true)}>{label}</button>}
      {open && <Modal title={title} onClose={close} busy={busy} wide={wide}>{children(close)}</Modal>}
    </>
  );
}
