import { createPortal } from 'react-dom';
import { climbsSpec } from '../data/climbSchema';
import CollectionEditor from './CollectionEditor';
import Modal from './Modal';

// Admin "Edit climb": this climb's form only, in a modal. Saved → reload to show the changes. Portalled so the
// climb page's side-card styles don't reach it.
export default function ClimbEditModal({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  return createPortal(
    <Modal title={`Edit ${title}`} onClose={onClose} wide>
      <CollectionEditor spec={climbsSpec} initialId={id} only onSaved={() => window.location.reload()} />
    </Modal>,
    document.body,
  );
}
