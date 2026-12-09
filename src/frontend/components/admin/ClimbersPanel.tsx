import type { AdminReg } from '../../data/adminRegistrations';
import { certificateCount, certificateLabels, groupByAccommodation, groupByTrail, guestsIn, peopleIn, type Column } from '../../data/climbers';
import type { FeeContext } from '../../data/feeEngine';

// Names in one column, guests under their member; "(pays own)" and certificates flagged (old ClimberColumns).
function Names({ col, ctx, certs = [] }: { col: Column<AdminReg>; ctx: FeeContext; certs?: string[] }) {
  return (
    <div className="climbers-col">
      <h4>{col.title} <small>· {peopleIn(col.regs, col.labels)}</small></h4>
      <ul>
        {col.regs.map((r) => {
          const own = r.raw.selfPaidFees instanceof Array && col.labels.some((l) => (r.raw.selfPaidFees as string[]).includes(l));
          const n = certificateCount(r, ctx, certs);
          return (
            <li key={r.id}>{r.name}{own && <small> (pays own)</small>}{n > 0 && <small> (certificate{n > 1 ? ` ×${n}` : ''})</small>}
              {guestsIn(r, col.labels).map((g, i) => <div key={i} className="climbers-guest">+ {g.name} (guest)</div>)}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Who's climbing each trail (multi-trail climbs) and who stays in each accommodation option.
export default function ClimbersPanel({ regs }: { regs: AdminReg[] }) {
  const ctx = regs[0]?.ctx;
  if (!ctx) return null;
  const { trails, none } = groupByTrail(regs, ctx);
  const stay = groupByAccommodation(regs, ctx);
  if (!trails.length && !stay.options.length) return null;
  return (
    <details className="register-section">
      <summary><strong>Who’s climbing and staying</strong></summary>
      {trails.length > 0 && (
        <>
          <h3>Trails</h3>
          <div className="climbers-grid">
            {trails.map((t) => <Names key={t.title} col={t} ctx={ctx} certs={certificateLabels(ctx, t.title)} />)}
            {none.length > 0 && <Names col={{ title: 'No trail fee yet', labels: [], regs: none }} ctx={ctx} />}
          </div>
        </>
      )}
      {stay.options.length > 0 && (
        <>
          <h3>Accommodation</h3>
          <p className="climb-muted">From the accommodation each person chose. “No accommodation chosen” includes people finding their own.</p>
          <div className="climbers-grid">
            {stay.options.map((o) => <Names key={o.title} col={o} ctx={ctx} />)}
            <Names col={{ title: 'No accommodation chosen', labels: [], regs: stay.none }} ctx={ctx} />
          </div>
        </>
      )}
    </details>
  );
}
