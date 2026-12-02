import { climbsSpec } from '../data/climbSchema';
import CollectionEditor from './CollectionEditor';
import Modal from './Modal';

// Admin "Edit climb" on the climb page: this climb's form only, in a modal. Saved → reload to show the changes.
export default function ClimbEditModal({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  return (
    <Modal title={`Edit ${title}`} onClose={onClose}>
      <CollectionEditor spec={climbsSpec} initialId={id} only onSaved={() => window.location.reload()} />
    </Modal>
  );
}
