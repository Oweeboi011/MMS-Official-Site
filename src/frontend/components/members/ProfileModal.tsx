import Modal from '../Modal';
import ProfileCard from './ProfileCard';
import type { FullRow } from '../../data/memberDirectory';

// A profile over the list it was opened from, so search and filters stay put. Links to it keep working (the URL has the id).
export default function ProfileModal({ row, admin, onClose }: { row: FullRow | undefined; admin: boolean; onClose: () => void }) {
  return (
    <Modal title={row ? `${row.name}'s profile` : 'Profile'} cover wide onClose={onClose}>
      {row ? <ProfileCard r={row} admin={admin} /> : <p className="profile-missing">No account with this id.</p>}
    </Modal>
  );
}
