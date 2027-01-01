import { Fragment, useCallback, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ClimbItinerary from '../components/ClimbItinerary';
import { ClimbManagerGate } from '../components/admin/RegistrationTable';
import { isTraining } from '../data/climbs';
import type { ClimbDetail } from '../data/climbDetail';
import { useAdminList } from '../components/admin/useAdminList';
import { byPickup, sheetRows, sheetTotals, type SheetRow } from '../data/climbDaySheet';
import { climbRegistrations } from '../services/adminRegistrations';
import { useClimb } from '../services/useClimb';
import { peso } from '../lib/peso';
import { manilaStamp } from '../lib/manila';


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

const statusCell = (status: SheetRow['status']) => (status === 'confirmed' ? 'Confirmed' : <span className="dupe-tag">Pending</span>);
const waiverCell = (waiver: string) => (waiver === 'NOT signed' ? <span className="dupe-tag">{waiver}</span> : waiver);

function SheetTable({ rows, label, number }: { rows: SheetRow[]; label: string; number: (r: SheetRow) => number }) {
  const pickups = rows.some((r) => r.pickup);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrollable region must be keyboard focusable
    <div className="table-wrap" role="region" aria-label={label} tabIndex={0}><table className="day-sheet">
      <thead><tr><th>#</th><th>Present</th><th>Participant</th><th>Status</th>{pickups && <th>Pickup</th>}<th>Emergency contact</th><th>Health</th><th>Waiver · docs</th><th>Balance</th><th>Donation</th></tr></thead>
      <tbody>
        {rows.map((r) => {
          const n = number(r);
          return (
            <Fragment key={r.id}>
              <tr>
                <td>{n}</td>
                <td><span className="tick-box" aria-label={`Present: ${r.name}`} /></td>
                <td><strong>{r.name}</strong><br /><small>{r.type} · {r.mobile}</small>{r.certificates.map((c, i) => <Fragment key={`${c}-${i}`}><br /><small>{c}</small></Fragment>)}</td>
                <td>{statusCell(r.status)}</td>
                {pickups && <td>{r.pickup || '—'}</td>}
                <td>{r.emergency || '—'}</td>
                <td>{r.medical || '—'}</td>
                <td>{waiverCell(r.waiver)}<br /><small>{r.docs} doc(s)</small></td>
                <td>{r.balance ? peso(r.balance) : 'paid'}{r.tba ? ' + TBA' : ''}</td>
                <td>{r.pledge || '—'}</td>
              </tr>
              {r.guests.map((guest, j) => (
                <tr key={j}>
                  <td>{n}.{j + 1}</td>
                  <td><span className="tick-box" aria-label={`Present: ${guest}`} /></td>
                  <td><strong>{guest}</strong><br /><small>Guest of {r.name}</small></td>
                  <td>{statusCell(r.status)}</td>
                  {pickups && <td>{r.pickup || '—'}</td>}
                  <td colSpan={5}>See lead registration; verify guest requirements separately.</td>
                </tr>
              ))}
            </Fragment>
          );
        })}
      </tbody>
    </table></div>
  );
}

const printedAt = () => manilaStamp(Date.now());

function Sheet({ climbId, climb }: { climbId: string; climb: ClimbDetail | null }) {
  const load = useCallback(() => climbRegistrations(climbId), [climbId]);
  const { rows, message } = useAdminList(load);
  const [grouped, setGrouped] = useState(false);
  const [stamp] = useState(printedAt);
  if (!rows) return message ? <p role="alert">{message}</p> : <p role="status">Loading…</p>;
  const sheet = sheetRows(rows);
  const t = sheetTotals(sheet);
  const numbers = new Map(sheet.map((r, i) => [r.id, i + 1]));
  const number = (r: SheetRow) => numbers.get(r.id) ?? 0;
  const anyPickup = sheet.some((r) => r.pickup);
  return (
    <>
      {climb ? <FieldPlan climb={climb} /> : <p role="note">Climb details unavailable. This sheet contains the roster only.</p>}
      <h2>Field roster</h2>
      <p className="climb-notice" role="note">Confidential: health and emergency details. Keep it with the team leader and destroy it after the climb.</p>
      <p className="climb-muted">Printed {stamp} (Manila). Changes after this time are not on paper.</p>
      <p className="no-print"><button type="button" className="btn btn-primary" onClick={() => window.print()}>Print or save as PDF</button> before leaving coverage.</p>
      {anyPickup && <p className="no-print"><label><input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} /> Group by pickup point</label></p>}
      <p><strong>{t.people}</strong> people listed: <strong>{t.confirmed}</strong> confirmed · <strong>{t.pending}</strong> pending</p>
      <p>Registration records: <strong>{t.withMedical}</strong> with health notes · <strong>{t.unsignedWaivers}</strong> waivers unsigned · <strong>{t.owing}</strong> with a balance{t.certificates > 0 && <> · <strong>{t.certificates}</strong> finisher certificate(s) ordered</>}</p>
      <p>Use the Present boxes on paper. The site does not save these check marks.</p>
      {grouped
        ? byPickup(sheet, climb?.pickupPoints ?? []).map((g) => (
          <section key={g.pickup || 'none'}>
            <h3>{g.pickup || 'No pickup assigned'} ({sheetTotals(g.rows).people})</h3>
            <SheetTable rows={g.rows} label={`Participants: ${g.pickup || 'no pickup assigned'}`} number={number} />
          </section>
        ))
        : <SheetTable rows={sheet} label="Participants" number={number} />}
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
