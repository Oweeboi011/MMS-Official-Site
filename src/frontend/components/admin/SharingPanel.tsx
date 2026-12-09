import { useState } from 'react';
import type { AdminReg } from '../../data/adminRegistrations';
import { shareables } from '../../data/climbers';
import { saveServiceGroups } from '../../services/adminRegistrations';

type Run = (a: () => Promise<void>) => Promise<boolean>;

// Group people who share one unit (porter): the cost splits evenly and only one is booked per group.
export default function SharingPanel({ climbId, regs, run, busy }: { climbId: string; regs: AdminReg[]; run: Run; busy: boolean }) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const ctx = regs[0]?.ctx;
  const list = ctx ? shareables(regs, ctx) : [];
  if (!ctx || !list.length) return null;
  const nameOf = (id: string) => regs.find((r) => r.id === id)?.name ?? 'Removed registration';
  const save = (label: string, groups: string[][]) => void run(() => saveServiceGroups(climbId, label, groups.filter((g) => g.length >= 2)));
  return (
    <details className="register-section">
      <summary><strong>Service sharing</strong> · {list.map((s) => `${s.label}: ${s.unitsNeeded} to book`).join(' · ')}</summary>
      {list.map((s) => {
        const all = ctx.groups[s.label] ?? [];
        const mine = picked[s.label] ?? [];
        const pick = (id: string, on: boolean) => setPicked((p) => ({ ...p, [s.label]: on ? [...mine, id] : mine.filter((x) => x !== id) }));
        return (
          <section key={s.label} className="sharing">
            <h3>{s.label} <small>· {s.availing.length} availing → {s.unitsNeeded} to book ({s.groups.length} group{s.groups.length === 1 ? '' : 's'} + {s.solo.length} solo)</small></h3>
            {all.map((ids, gi) => (
              <p key={ids.join()} className="sharing-group">
                <strong>Group {gi + 1}:</strong> {ids.map(nameOf).join(', ')}{' '}
                <button type="button" className="link-button" disabled={busy} onClick={() => save(s.label, all.filter((_, j) => j !== gi))}>Ungroup</button>
              </p>
            ))}
            {s.solo.length > 0 && (
              <fieldset>
                <legend>Solo: tick two or more who share one {s.label.toLowerCase()}</legend>
                {s.solo.map((r) => <label key={r.id} className="consent-check"><input type="checkbox" checked={mine.includes(r.id)} disabled={busy} onChange={(e) => pick(r.id, e.target.checked)} /> {r.name}</label>)}
                <p><button type="button" className="btn" disabled={busy || mine.length < 2} onClick={() => { save(s.label, [...all, mine]); setPicked((p) => ({ ...p, [s.label]: [] })); }}>Group selected ({mine.length})</button></p>
              </fieldset>
            )}
          </section>
        );
      })}
    </details>
  );
}
