import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { readAdminHint, subscribeSignedInHint } from '../lib/signedInHint';
import Modal from './Modal';

const EventEditor = lazy(() => import('./EventEditor')); // the Firebase editor loads only when someone adds
const ClimbEditModal = lazy(() => import('./ClimbEditModal')); // admins: climbs are theirs to write

// "Add event" on the calendar: a blank event on the chosen day; the editor checks who may add. Admins can start a
// training climb (BMCM, members only) on that day instead: a draft until they open it.
export default function AddEvent({ day }: { day: string }) {
  const [open, setOpen] = useState<'event' | 'climb' | null>(null);
  const [busy, setBusy] = useState(false);
  const admin = useSyncExternalStore(subscribeSignedInHint, readAdminHint, () => false);
  const close = () => setOpen(null);
  return (
    <div className="cal-add">
      <button type="button" className="btn btn-primary" onClick={() => setOpen('event')}>+ Add event</button>
      {admin && <button type="button" className="btn" onClick={() => setOpen('climb')}>+ Training climb</button>}
      {open === 'event' && (
        <Modal title="Add event" onClose={close} wide busy={busy}>
          <Suspense fallback={<p role="status">Opening…</p>}>
            <EventEditor event={{ start: day, title: '', kind: 'Organization' }} onDone={close} onBusyChange={setBusy} />
          </Suspense>
        </Modal>
      )}
      {open === 'climb' && (
        <Suspense fallback={<p role="status">Opening…</p>}>
          <ClimbEditModal title="New training climb" preset={{ type: 'training', status: 'draft', startDate: day }} onClose={close} />
        </Suspense>
      )}
    </div>
  );
}
