import { runsClimbs } from '../data/contentRights';
import { useEffect, useState } from 'react';
import type { RecordRow } from '../data/records';
import { loadContacts } from '../services/climbContacts';
import ContactReach from './ContactReach';
import { useAccount } from '../services/useAccount';

// Admins and MMS members (account type Member) on the climb page: guides, LGU, homestays, transport. Read-only; edit under Registrants.
export default function ClimbContacts({ id }: { id: string }) {
  const state = useAccount();
  const account = state.status === 'signedIn' ? state.account : null;
  const admin = Boolean(account && runsClimbs(account));
  const allowed = admin || account?.membership?.accountType === 'member';
  const [rows, setRows] = useState<RecordRow[] | null>(null);
  useEffect(() => {
    if (!allowed) return undefined;
    let live = true;
    loadContacts(id).then((s) => { if (live) setRows(s.rows); }, () => { if (live) setRows([]); });
    return () => { live = false; };
  }, [id, allowed]);
  if (!allowed || !rows) return null;
  return (
    <section className="aside-card no-print" aria-labelledby="climb-contacts">
      <h2 id="climb-contacts">Contacts (members only)</h2>
      {rows.length ? (
        <dl className="fact-list">
          {rows.map((r, i) => (
            <div key={i /* position is the identity */}>
              <dt>{String(r.role)}</dt>
              <dd>{String(r.name)}{r.mobile ? <> · <ContactReach value={String(r.mobile)} /></> : null}{r.notes ? <small className="climb-muted"> · {String(r.notes)}</small> : null}</dd>
            </div>
          ))}
        </dl>
      ) : <p className="climb-muted">{admin ? 'None yet. Add them under Registrants → Contacts.' : 'None posted yet.'}</p>}
    </section>
  );
}
