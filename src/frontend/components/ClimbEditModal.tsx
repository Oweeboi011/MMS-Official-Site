import { createPortal } from 'react-dom';
import { climbsSpecFor } from '../data/climbSchema';
import { canManageClimb, isOfficer } from '../data/contentRights';
import { useAccount } from '../services/useAccount';
import CollectionEditor from './CollectionEditor';
import ExpensesCard from './ExpensesCard';
import Modal from './Modal';

type Preset = Parameters<typeof CollectionEditor>[0]['preset'];

// Admin "Edit climb": this climb's form only, in a modal; no id + preset: a new climb (a training climb from Add
// event), opened in Admin once saved. The real role is checked first: the button only had the session hint.
export default function ClimbEditModal({ id, title, preset, onClose }: { id?: string; title: string; preset?: Preset; onClose: () => void }) {
  const state = useAccount();
  const officer = state.status === 'signedIn' && isOfficer({ role: state.account.role, groups: state.account.groups ?? [] });
  let body = <p role="status">Opening…</p>;
  if (state.status === 'signedIn' && !canManageClimb({ role: state.account.role, groups: state.account.groups ?? [] }, true)) body = <p>Only admins and contributors can add or edit climbs.</p>;
  else if (state.status === 'signedIn') {
    // By id, not reload: a new name or date changes the readable address.
    const saved = (newId: string) => (id ? window.location.replace(`/climbs/${encodeURIComponent(id)}`) : window.location.assign(`/admin?edit=${encodeURIComponent(newId)}`));
    body = <><CollectionEditor spec={climbsSpecFor(state.account.role === 'admin')} initialId={id} preset={preset} only onSaved={saved} />{id && officer && <ExpensesCard id={id} store="climbExpenses" training />}</>;
  } else if (state.status !== 'loading') body = <p>Sign in as an admin to edit climbs.</p>;
  return createPortal(<Modal title={id ? `Edit ${title}` : title} onClose={onClose} wide>{body}</Modal>, document.body);
}
