import { Fragment, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import ClimbItinerary from '../components/ClimbItinerary';
import { ClimbManagerGate } from '../components/admin/RegistrationTable';
import { isTraining } from '../data/climbs';
import type { ClimbDetail } from '../data/climbDetail';
import { useAdminList } from '../components/admin/useAdminList';
import { sheetRows, sheetTotals } from '../data/climbDaySheet';
import { climbRegistrations } from '../services/adminRegistrations';
import { useClimb } from '../services/useClimb';
import { peso } from '../lib/peso';


function FieldPlan({ climb }: { climb: ClimbDetail }) {
  return (
    <>
      {climb.cancelled && <p className="climb-notice">Cancelled{climb.cancellationReason && `: ${climb.cancellationReason}`}</p>}
      <ClimbItinerary days={climb.itinerary} />
      {climb.officers.length > 0 && (
        <section>
          <h2>Climb officers</h2>
          <ul>{climb.officers.map((o, i) => <li key={`${o.role}-${i}`}>{[o.role, o.name].filter(Boolean).join(': ')}</li>)}</ul>
        </section>
      )}
      {climb.pickupPoints.length > 0 && <p><strong>Pickup points:</strong> {climb.pickupPoints.join(' · ')}</p>}
      {climb.waterNote && <p><strong>Water sources:</strong> {climb.waterNote}</p>}
    </>
  );
}

function Sheet({ climbId, climb }: { climbId: string; climb: ClimbDetail | null }) {
  const load = useCallback(() => climbRegistrations(climbId), [climbId]);
  const { rows, message } = useAdminList(load);
  if (!rows) return message ? <p role="alert">{message}</p> : <p role="status">Loading…</p>;
  const sheet = sheetRows(rows);
  const t = sheetTotals(sheet);
  return (
    <>
      {climb ? <FieldPlan climb={climb} /> : <p role="note">Climb details unavailable. This sheet contains the roster only.</p>}
      <h2>Field roster</h2>
      <p className="climb-notice" role="note">Confidential: health and emergency details. Keep it with the team leader and destroy it after the climb.</p>
      <p className="no-print"><button type="button" className="btn btn-primary" onClick={() => window.print()}>Print or save as PDF</button> before leaving coverage.</p>
      <p><strong>{t.people}</strong> people listed: <strong>{t.confirmed}</strong> confirmed · <strong>{t.pending}</strong> pending</p>
      <p>Registration records: <strong>{t.withMedical}</strong> with health notes · <strong>{t.unsignedWaivers}</strong> waivers unsigned · <strong>{t.owing}</strong> with a balance</p>
      <p>Use the Present boxes on paper. The site does not save these check marks.</p>
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must be keyboard focusable */}
      <div className="table-wrap" role="region" aria-label="Participants" tabIndex={0}><table className="day-sheet">
        <thead><tr><th>#</th><th>Present</th><th>Participant</th><th>Status</th><th>Emergency contact</th><th>Health</th><th>Waiver · docs</th><th>Balance</th><th>Donation</th></tr></thead>
        <tbody>
          {sheet.map((r, i) => {
            const status = r.status === 'confirmed' ? 'Confirmed' : 'Pending';
            return (
              <Fragment key={r.id}>
                <tr>
                  <td>{i + 1}</td>
                  <td><span className="tick-box" aria-label={`Present: ${r.name}`} /></td>
                  <td><strong>{r.name}</strong><br /><small>{r.type} · {r.mobile}</small></td>
                  <td>{status}</td>
                  <td>{r.emergency || '—'}</td>
                  <td>{r.medical || '—'}</td>
                  <td>{r.waiver}<br /><small>{r.docs} doc(s)</small></td>
                  <td>{r.balance ? peso(r.balance) : 'paid'}{r.tba ? ' + TBA' : ''}</td>
                  <td>{r.pledge || '—'}</td>
                </tr>
                {r.guests.map((guest, j) => (
                  <tr key={j}>
                    <td>{i + 1}.{j + 1}</td>
                    <td><span className="tick-box" aria-label={`Present: ${guest}`} /></td>
                    <td><strong>{guest}</strong><br /><small>Guest of {r.name}</small></td>
                    <td>{status}</td>
                    <td colSpan={5}>See lead registration; verify guest requirements separately.</td>
                  </tr>
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table></div>
    </>
  );
}

function ClimbDaySheet({ id }: { id: string }) {
  const climb = useClimb(id);
  return (
    <main><section className="section page-section"><div className="shell day-sheet-page">
      <h1>{climb?.title ?? 'Climb'} · climb-day sheet</h1>
      <p className="climb-muted">{climb ? [climb.dates, climb.location].filter(Boolean).join(' · ') : ''}</p>
      <ClimbManagerGate training={climb === undefined ? undefined : Boolean(climb && isTraining(climb))}>{() => <Sheet climbId={id} climb={climb ?? null} />}</ClimbManagerGate>
      <p className="no-print"><Link className="btn" to={`/admin/climbs/${id}`}>Back to registrations</Link></p>
    </div></section></main>
  );
}

// #96 / #153: printable roster for the jump-off (pending + confirmed). Print or save as PDF to use offline.
export default function ClimbDaySheetPage() {
  const { id = '' } = useParams();
  return <ClimbDaySheet key={id} id={id} />;
}
