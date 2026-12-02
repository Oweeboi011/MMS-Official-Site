import { useEffect, useRef, type ReactNode } from 'react';

// A native <dialog>, opened on mount: focus stays inside, the page behind is inert. Only Close closes it (owner ask):
// Escape and backdrop clicks are ignored, so a half-filled form isn't lost.
// `wide`: room for a full form (Edit climb). `cover`: no title bar, a round close button over the first child (an event's poster), body edge to edge.
export default function Modal({ title, onClose, children, narrow, wide, cover }: { title: string; onClose: () => void; children: ReactNode; narrow?: boolean; wide?: boolean; cover?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    // Desktop: start in the first field, not on Close. Phones skip it so the keyboard doesn't cover the form.
    if (window.matchMedia?.('(pointer: fine)').matches) dialog.querySelector<HTMLElement>('.modal-body :is(input:not([type="hidden"]), select, textarea)')?.focus();
  }, []);
  // Old browsers (and jsdom) lack dialog.close(): close through onClose directly.
  const shut = () => (typeof ref.current?.close === 'function' ? ref.current.close() : onClose());
  return (
    <dialog ref={ref} className={`modal${narrow ? ' modal-narrow' : ''}${wide ? ' modal-wide' : ''}${cover ? ' modal-cover' : ''}`} aria-label={title} onClose={onClose} onCancel={(e) => e.preventDefault()}>
      {cover
        ? <button type="button" className="modal-x" aria-label="Close" onClick={shut}>×</button>
        : (
          <header className="modal-head">
            <h2>{title}</h2>
            <button type="button" className="chip" onClick={shut}>Close</button>
          </header>
        )}
      <div className="modal-body">{children}</div>
    </dialog>
  );
}
