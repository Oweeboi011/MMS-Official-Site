import { serviceFigures } from '../../data/serviceFigures';
import { INSIGHTS, callInsight } from '../../services/insights';
import { Panel } from './InsightPanels';
import Loaded from './Loaded';

function ServiceCard({ name, title }: { name: string; title: string }) {
  return (
    <Panel title={title}>
      <Loaded load={() => callInsight(name).then((d) => serviceFigures(name, d))} what={title}>
        {({ rows, note }) => (note
          ? <p className="climb-muted">{note}</p>
          : <dl className="insight">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>)}
      </Loaded>
    </Panel>
  );
}

export default function ServiceCards() {
  return <div className="panel-grid">{INSIGHTS.map(([name, title]) => <ServiceCard key={name} name={name} title={title} />)}</div>;
}
