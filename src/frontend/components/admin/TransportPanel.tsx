import { useEffect, useState } from 'react';
import type { AdminReg } from '../../data/adminRegistrations';
import { vanCodec, vanColumns, vansOf, type Van } from '../../data/climbPrivate';
import { rowsFromForm, rowsProblem, rowsToForm } from '../../data/records';
import { transportPlan, type TransportPlan } from '../../data/transport';
import { asksTravel, NO_TRAVEL, RIDE_LABEL, travelOptions, travelValue } from '../../data/travel';
import { setPickupPoint, setTravel, setVan } from '../../services/adminRegistrations';
import { loadClimbPrivateRaw, saveVans } from '../../services/climbPrivate';
import DataTable from '../DataTable';
import RecordsInput from '../RecordsInput';

type Run = (a: () => Promise<void>) => Promise<boolean>;
interface Props { climbId: string; regs: AdminReg[]; points?: string[]; run: Run; busy: boolean }

const seats = (l: TransportPlan['vans'][number]) => (l.van.seats ? `${l.people} of ${l.van.seats}` : String(l.people));

function RideSelect({ reg, run, busy }: { reg: AdminReg; run: Run; busy: boolean }) {
  const fees = reg.ctx?.fees ?? [];
  if (reg.travel.ride === 'van' && !asksTravel(true, fees)) return <>{RIDE_LABEL.van} (everyone pays for it)</>;
  const options = travelOptions(fees);
  const value = travelValue(reg.travel);
  const known = options.some((o) => o.value === value);
  const pick = (v: string) => void run(() => setTravel(reg, options.find((o) => o.value === v)?.travel ?? NO_TRAVEL));
  return (
    <select aria-label={`How ${reg.name} gets there`} value={value} disabled={busy} onChange={(e) => pick(e.target.value)}>
      <option value="">{RIDE_LABEL['']}</option>
      {!known && value && <option value={value}>{RIDE_LABEL[reg.travel.ride]}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

function Pick({ label, value, options, disabled, onPick }: { label: string; value: string; options: [string, string][]; disabled: boolean; onPick: (v: string) => void }) {
  return (
    <select aria-label={label} value={options.some(([v]) => v === value) ? value : ''} disabled={disabled} onChange={(e) => onPick(e.target.value)}>
      <option value="">Not set</option>
      {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
    </select>
  );
}

function People({ plan, points, run, busy }: { plan: TransportPlan; points: string[]; run: Run; busy: boolean }) {
  const vans = plan.vans.map((l): [string, string] => [l.van.id, `${l.van.name} (${seats(l)})`]);
  return (
    <DataTable caption="Who gets there how" className="participant-table" head={['Name', 'Getting there', 'Seats to share', ...(vans.length ? ['Van'] : []), ...(points.length ? ['Pickup point'] : []), 'Payment']}>
      {plan.rows.map((r) => {
        const rides = r.travel.ride === 'van';
        return (
          <tr key={r.id}>
            <th scope="row">{r.name}{r.headcount > 1 && ` + ${r.headcount - 1}`}</th>
            <td><RideSelect reg={r} run={run} busy={busy} /></td>
            <td>{r.travel.seats || '—'}</td>
            {vans.length > 0 && <td>{rides ? <Pick label={`Van for ${r.name}`} value={r.vanId} options={vans} disabled={busy} onPick={(v) => void run(() => setVan(r, v))} /> : '—'}</td>}
            {points.length > 0 && <td>{rides ? <Pick label={`Pickup point for ${r.name}`} value={r.pickup} options={points.map((p) => [p, p])} disabled={busy} onPick={(v) => void run(() => setPickupPoint(r, v))} /> : '—'}</td>}
            <td>{r.paymentLabel}</td>
          </tr>
        );
      })}
    </DataTable>
  );
}

function Vans({ plan }: { plan: TransportPlan }) {
  if (!plan.vans.length) return null;
  return (
    <DataTable caption="Vans" className="participant-table" head={['Van', 'Driver', 'Pickup', 'Seats taken', 'Riders']}>
      {plan.vans.map((l) => (
        <tr key={l.van.id}>
          <th scope="row">{l.van.name}</th>
          <td>{[l.van.driver, l.van.mobile].filter(Boolean).join(' · ') || '—'}</td>
          <td>{[l.van.pickup, l.van.time].filter(Boolean).join(' · ') || '—'}</td>
          <td>{seats(l)}{l.over > 0 && <span className="trainee-badge is-behind">⚠ {l.over} too many</span>}</td>
          <td>{l.riders.map((r) => r.name).join(', ') || '—'}</td>
        </tr>
      ))}
    </DataTable>
  );
}

function VanEditor({ vans, busy, onSave }: { vans: unknown; busy: boolean; onSave: (rows: unknown) => void }) {
  const [value, setValue] = useState(() => rowsToForm(vanCodec.decode(vans)));
  const [problem, setProblem] = useState('');
  const save = () => {
    const p = rowsProblem('Vans', vanColumns, rowsFromForm(value));
    setProblem(p ?? '');
    if (!p) onSave(vanCodec.encode(rowsFromForm(value)));
  };
  return (
    <details>
      <summary>Add or edit vans</summary>
      <RecordsInput id="vans" label="Vans" columns={vanColumns} value={value} disabled={busy} onChange={setValue} />
      {problem && <p role="alert" className="field-error">{problem}</p>}
      <button type="button" className="btn btn-primary" disabled={busy} onClick={save}>Save vans</button>
    </details>
  );
}

// Everyone's answer (officers can set it for them), the vans, and who rides which. Riders see their van in My climbs.
export default function TransportPanel({ climbId, regs, points = [], run, busy }: Props) {
  const [stored, setStored] = useState<{ vans: unknown; version: number } | 'error'>();
  useEffect(() => {
    let live = true;
    loadClimbPrivateRaw(climbId).then((d) => { if (live) setStored({ vans: d.vans, version: 0 }); }, () => { if (live) setStored('error'); });
    return () => { live = false; };
  }, [climbId]);
  const vans: Van[] = stored && stored !== 'error' ? vansOf(stored.vans) : [];
  const plan = transportPlan(regs, vans);
  if (!plan.rows.length) return null;
  const save = (rows: unknown) => void run(async () => {
    const saved = await saveVans(climbId, rows);
    setStored((s) => ({ vans: saved, version: s && s !== 'error' ? s.version + 1 : 1 }));
  });
  return (
    <details className="register-section" open>
      <summary><strong>Transport</strong> · {plan.people.van} in the MMS van</summary>
      <p role="status">MMS van: {plan.people.van} · Own transport: {plan.people.own} ({plan.seatsOffered} seats to share) · Not sure yet: {plan.people.unsure} · No answer yet: {plan.people['']}{vans.length > 0 && ` · Not in a van yet: ${plan.unassigned}`}</p>
      <People plan={plan} points={points} run={run} busy={busy} />
      <Vans plan={plan} />
      {/* Never offer an empty form after a failed load: saving it would replace what is stored. */}
      {stored === 'error' && <p role="alert">Could not load the vans. Reload the page to edit them.</p>}
      {stored && stored !== 'error' && <VanEditor key={stored.version} vans={stored.vans} busy={busy} onSave={save} />}
    </details>
  );
}
