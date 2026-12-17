import Avatar from '../Avatar';
import { BADGE_LABEL, type RoleBadge } from '../../data/memberDirectory';

// Icons on a coloured disc: crown, shield, star, mountain. Fixed colours so they read the same in light and dark.
const ICON: Record<RoleBadge, { color: string; ink: string; path: string }> = {
  president: { color: '#e1b827', ink: '#171913', path: 'M3 18h18l-1.5-10-4.5 4-3-6-3 6-4.5-4z' },
  bot: { color: '#252b73', ink: '#fff', path: 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z' },
  execom: { color: '#a92e2a', ink: '#fff', path: 'M12 2l3 7h7l-5.5 4.5 2 7.5-6.5-4.5L5.5 21l2-7.5L2 9h7z' },
  tcom: { color: '#2f7a44', ink: '#fff', path: 'M2 20l7-12 4 6 3-4 6 10z' },
};

// A person's photo with a badge for their committee or office; the badge carries the accessible name.
export default function BadgedAvatar({ uid, name, size, badge, photo = true }: { uid: string; name: string; size?: 'large'; badge: RoleBadge | null; photo?: boolean }) {
  if (!badge) return <Avatar uid={uid} name={name} size={size} photo={photo} />;
  const { color, ink, path } = ICON[badge];
  return (
    <span className="badged">
      <Avatar uid={uid} name={name} size={size} photo={photo} />
      <span className="role-badge" style={{ background: color, color: ink }} role="img" aria-label={BADGE_LABEL[badge]} title={BADGE_LABEL[badge]}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} fill="currentColor" /></svg>
      </span>
    </span>
  );
}
