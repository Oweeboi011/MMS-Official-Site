import { useEffect, useRef, type ReactNode } from 'react';

// A native <dialog>, opened on mount: focus stays inside, Escape closes, the page behind is inert. Backdrop click closes.
// `wide`: room for a full form (Edit climb). `cover`: no title bar, a round close button over the first child (an event's poster), body edge to edge.
export default function Modal({ title, onClose, children, narrow, wide, cover }: { title: string; onClose: () => void; children: ReactNode; narrow?: boolean; wide?: boolean; cover?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }, []);
  // Old browsers (and jsdom) lack dialog.close(): close through onClose directly.
  const shut = () => (typeof ref.current?.close === 'function' ? ref.current.close() : onClose());
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- backdrop click is a mouse shortcut; Escape and Close work
    <dialog ref={ref} className={`modal${narrow ? ' modal-narrow' : ''}${wide ? ' modal-wide' : ''}${cover ? ' modal-cover' : ''}`} aria-label={title} onClose={onClose} onClick={(e) => { if (e.target === ref.current) shut(); }}>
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
