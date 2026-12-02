import { MOUNTAIN_STATS, type MountainRow } from '../data/climbDetail';

// Trilogies and circuits: one fact card per summit, only the stats someone filled in.
export default function ClimbMountains({ mountains }: { mountains: MountainRow[] }) {
  if (!mountains.length) return null;
  return (
    <section className="climb-block" aria-labelledby="climb-mountains">
      <h2 id="climb-mountains">Mountains on this climb</h2>
      <div className="climb-main">
        {mountains.map((m) => (
          <section key={m.name} className="aside-card" aria-label={m.name}>
            <h3>{m.name}</h3>
            <dl className="fact-list">
              {MOUNTAIN_STATS.filter(([k]) => m[k]).map(([k, label]) => <div key={k}><dt>{label}</dt><dd>{m[k]}</dd></div>)}
            </dl>
          </section>
        ))}
      </div>
    </section>
  );
}
