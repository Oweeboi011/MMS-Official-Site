import { lazy, Suspense, useId, useState } from 'react';
import Avatar from './Avatar';
import { MemberSummary } from './members/ProfileButton';

const PublicProfile = lazy(() => import('./members/PublicProfile'));
interface Officer { role: string; name: string; uid: string }
interface Props { officers: Officer[]; title: string; dates: string; heading?: string; empty?: string }

// A climb's or event's officers; each name opens their profile (roles in MMS, climbs they served on).
export default function ClimbOfficers({ officers, title, dates, heading = 'Climb officers', empty }: Props) {
  const [open, setOpen] = useState<Officer | null>(null);
  const titleId = useId();
  if (!officers.length && !empty) return null;
  return (
    <section className="aside-card" aria-labelledby={titleId}>
      <h2 id={titleId}>{heading}</h2>
      {!officers.length ? <p className="climb-muted">{empty}</p> : <ul className="officer-list">
        {officers.map((o) => (
          <li key={o.name + o.role}>
            <button type="button" className="link-button" aria-haspopup="dialog" onClick={() => setOpen(o)}>
              <Avatar uid={o.uid} name={o.name} photo={Boolean(o.uid)} /> <strong>{o.name}</strong>
            </button>
            <span>{o.role}</span>
            <MemberSummary uid={o.uid} name={o.name} />
          </li>
        ))}
      </ul>}
      {open && (
        <Suspense fallback={null}>
          <PublicProfile uid={open.uid} name={open.name} here={{ role: open.role, title, dates }} onClose={() => setOpen(null)} />
        </Suspense>
      )}
    </section>
  );
}
