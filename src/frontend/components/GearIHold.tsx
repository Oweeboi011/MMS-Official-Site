import { useEffect, useState } from 'react';
import { dueText, isOverdue, type MyGear } from '../data/gear';
import { loadMyGear } from '../services/myGear';

// MMS gear out with this person, on their Profile.
export default function GearIHold() {
  const [gear, setGear] = useState<MyGear[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    loadMyGear().then((g) => { if (live) setGear(g); }, (e: Error) => { if (live) setError(`Couldn’t load the gear you hold: ${e.message}`); });
    return () => { live = false; };
  }, []);
  return (
    <section className="register-section aside-card" aria-labelledby="my-gear">
      <h2 id="my-gear">MMS gear I hold</h2>
      {error && <p role="alert" className="field-error">{error}</p>}
      {!gear && !error && <p role="status">Loading…</p>}
      {gear?.length === 0 && <p className="climb-muted">You have no MMS gear right now.</p>}
      {gear && gear.length > 0 && (
        <>
          <ul>{gear.map((g, i) => <li key={`${g.gear}-${i}`}>{g.gear} × {g.qty}{g.due && <> · <span className={isOverdue(g.due) ? 'task-overdue' : undefined}>{dueText(g.due)}</span></>}</li>)}</ul>
          <p className="climb-muted">Returned it, or something is wrong? Tell an MMS officer so they can update the list.</p>
        </>
      )}
    </section>
  );
}
