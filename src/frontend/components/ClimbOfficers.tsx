import { useEffect, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import type { ClimbDetail } from '../data/climbDetail';
import { clubRoles, officerClimbs, type OfficerClimb } from '../data/officerProfile';
import { loadClimbLog, loadOfficers } from '../services/publicData';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';
import Avatar from './Avatar';
import Modal from './Modal';

type Officer = ClimbDetail['officers'][number];

// Photos are for signed-in members only (member-photos); guests see initials. Details come from public data only.
function OfficerCard({ officer, climb, onClose }: { officer: Officer; climb: ClimbDetail; onClose: () => void }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const [about, setAbout] = useState<{ posts: string[]; climbs: OfficerClimb[] } | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([loadOfficers(), loadClimbLog()]).then(
      ([posts, climbs]) => { if (live) setAbout({ posts: clubRoles(officer.name, posts ?? []), climbs: officerClimbs(officer.name, climbs ?? [], climb.id ?? '', new Date()) }); },
      () => { if (live) setAbout({ posts: [], climbs: [] }); },
    );
    return () => { live = false; };
  }, [officer.name, climb.id]);
  return (
    <Modal title={officer.name} onClose={onClose}>
      <div className="officer-card">
        <Avatar uid={officer.uid} name={officer.name} size="large" photo={Boolean(officer.uid)} />
        <p><strong>{officer.role}</strong><br />{climb.title}{climb.dates && <> · {climb.dates}</>}</p>
      </div>
      {!signedIn && officer.uid && <p className="climb-muted">Sign in to see their photo.</p>}
      {!about && <p role="status" className="climb-muted">Loading…</p>}
      {about && about.posts.length > 0 && <><h3>With the organization</h3><ul>{about.posts.map((p) => <li key={p}>{p}</li>)}</ul></>}
      {about && (
        <>
          <h3>Other MMS climbs ({about.climbs.length})</h3>
          {about.climbs.length ? (
            <ul className="officer-climbs">{about.climbs.map((c) => <li key={c.id}><Link to={`/climbs/${c.id}`} onClick={onClose}>{c.title}</Link> · {c.dates} · {c.role}</li>)}</ul>
          ) : <p className="climb-muted">First climb listed on this site.</p>}
        </>
      )}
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
      {open && <OfficerCard officer={open} climb={climb} onClose={() => setOpen(null)} />}
    </section>
  );
}
