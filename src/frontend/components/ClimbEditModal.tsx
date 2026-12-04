import { createPortal } from 'react-dom';
import { climbsSpec } from '../data/climbSchema';
import type { FormValues } from '../data/siteSchemas';
import CollectionEditor from './CollectionEditor';
import Modal from './Modal';

// Admin "Edit climb": this climb's form only, in a modal; no id + preset: a new climb (a training climb from Add
// event). Saved → reload to show the changes. Portalled so the climb page's side-card styles don't reach it.
export default function ClimbEditModal({ id, title, preset, onClose }: { id?: string; title: string; preset?: FormValues; onClose: () => void }) {
  return createPortal(
    <Modal title={id ? `Edit ${title}` : title} onClose={onClose} wide>
      <CollectionEditor spec={climbsSpec} initialId={id} preset={preset} only onSaved={() => window.location.reload()} />
    </Modal>,
    document.body,
  );
}
