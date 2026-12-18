import { lazy, Suspense, useState } from 'react';
import type { ClimbDetail } from '../data/climbDetail';
import Avatar from './Avatar';
import { MemberSummary } from './members/ProfileButton';

const PublicProfile = lazy(() => import('./members/PublicProfile'));
type Officer = ClimbDetail['officers'][number];

// Climb officers; each name opens their profile (roles in MMS, climbs they served on).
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
            <MemberSummary uid={o.uid} name={o.name} />
          </li>
        ))}
      </ul>
      {open && (
        <Suspense fallback={null}>
          <PublicProfile uid={open.uid} name={open.name} here={{ role: open.role, title: climb.title, dates: climb.dates }} onClose={() => setOpen(null)} />
        </Suspense>
      )}
    </section>
  );
}
