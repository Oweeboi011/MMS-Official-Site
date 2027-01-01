import type { ClimbDetail } from '../data/climbDetail';
import RichText from './RichText';

type Notice = ClimbDetail['notices'][number];
const noticeList = (items: Notice[], label: string) => (
  <ul className="climb-notices" aria-label={label}>{items.map((n) => <li key={n.message} className={n.pinned ? 'is-pinned' : undefined}>{n.pinned && <strong>Reminder: </strong>}<RichText text={n.message} />{n.date && <small className="climb-muted"> · {n.date}</small>}</li>)}</ul>
);

// Pinned reminders stay in view; other updates fold under "Updates (N)" so the climb's facts come first.
// A finished climb drops them (stale reminders, menus).
export default function ClimbNotices({ climb }: { climb: ClimbDetail }) {
  if (climb.over || !climb.notices.length) return null;
  const pinned = climb.notices.filter((n) => n.pinned);
  const rest = climb.notices.filter((n) => !n.pinned);
  return (
    <>
      {pinned.length > 0 && noticeList(pinned, 'Reminders')}
      {rest.length > 0 && <details className="register-section climb-updates"><summary><strong>Updates</strong> ({rest.length})</summary>{noticeList(rest, 'Announcements')}</details>}
    </>
  );
}
