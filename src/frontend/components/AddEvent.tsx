import { lazy, Suspense, useState } from 'react';
import Modal from './Modal';

const EventEditor = lazy(() => import('./EventEditor')); // the Firebase editor loads only when someone adds

// "Add event" on the calendar: a blank event on the chosen day; the editor checks who may add.
export default function AddEvent({ day }: { day: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="cal-add">
      <button type="button" className="btn btn-primary" onClick={() => setOpen(true)}>+ Add event</button>
      {open && (
        <Modal title="Add event" onClose={() => setOpen(false)} wide>
          <Suspense fallback={<p role="status">Opening…</p>}>
            <EventEditor event={{ start: day, title: '', kind: 'Organization' }} onDone={() => setOpen(false)} />
          </Suspense>
        </Modal>
      )}
    </div>
  );
}
