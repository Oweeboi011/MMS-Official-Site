import { useState, useSyncExternalStore } from 'react';
import type { ClimbDetail } from '../data/climbDetail';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';
import Avatar from './Avatar';
import Modal from './Modal';

type Officer = ClimbDetail['officers'][number];

// Photos are for signed-in members only (member-photos); guests see initials.
function OfficerCard({ officer, climb, onClose }: { officer: Officer; climb: string; onClose: () => void }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  return (
    <Modal title={officer.name} onClose={onClose} narrow>
      <div className="officer-card">
        <Avatar uid={officer.uid} name={officer.name} size="large" photo={Boolean(officer.uid)} />
        <p><strong>{officer.role}</strong><br />{climb}</p>
      </div>
      {!signedIn && officer.uid && <p className="climb-muted">Sign in to see their photo.</p>}
    </Modal>
  );
}

// Climb officers; each name opens a card with their photo and role.
export default function ClimbOfficers({ climb }: { climb: ClimbDetail }) {
  const [open, setOpen] = useState<Officer | null>(null);
  if (!climb.officers.length) return null;
  return (
    <section className="aside-card" aria-labelledby="officers-title">
      <h2 id="officers-title">Climb officers</h2>
      <ul className="officer-list">
        {climb.officers.map((o) => (
          <li key={o.name + o.role}>
            <button type="button" className="link-button" aria-haspopup="dialog" onClick={() => setOpen(o)}>
              <Avatar uid={o.uid} name={o.name} photo={Boolean(o.uid)} /> <strong>{o.name}</strong>
            </button>
            <span>{o.role}</span>
          </li>
        ))}
      </ul>
      {open && <OfficerCard officer={open} climb={climb.title} onClose={() => setOpen(null)} />}
    </section>
  );
}
