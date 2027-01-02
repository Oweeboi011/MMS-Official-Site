import DataTable from '../DataTable';
import { Link } from 'react-router-dom';
import {
  docCompliance, noticeVolume, oldestPending, overdueUnpaid, paymentBreakdown, paymentTurnaround, staleDrafts, waiverRate, weeklyRegistrations,
} from '../../data/insightStats';
import { plainName } from '../../data/serviceFigures';
import type { InsightData } from '../../services/insightData';
import AdminStats from './AdminStats';

const when = (ms: number) => (ms ? new Date(ms).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }) : '—');

type Bar = [label: string, n: number, tone?: 'good' | 'warn' | 'bad'];

// One scale for the whole list, so the bars compare.
export function Bars({ rows }: { rows: Bar[] }) {
  const max = Math.max(...rows.map(([, n]) => n), 1);
  return (
    <ul className="bar-rows">
      {rows.map(([label, n, tone]) => (
        <li key={label}>
          <span className="bar-label">{label}</span>
          <span className="bar-track"><span className={tone ? 'bar-fill is-' + tone : 'bar-fill'} style={{ width: `${(n / max) * 100}%` }} /></span>
          <b>{n}</b>
        </li>
      ))}
    </ul>
  );
}

export function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="panel"><h3>{title}</h3>{children}</section>;
}

const none = (text: string) => <p className="climb-muted">{text}</p>;

export function Overview({ data }: { data: InsightData }) {
  const live = data.regs.filter((r) => r.status !== 'cancelled');
  const turnaround = paymentTurnaround(data.regs);
  return (
    <AdminStats items={[
      ['Climbs', String(data.climbs.length), false, '/admin'], ['Active registrations', String(live.length), false, '/admin/registrations'], ['Accounts', data.users === null ? '—' : String(data.users), false, '/admin/users'],
      ['Waiver completion', `${waiverRate(data.regs)}%`], ['Avg payment turnaround', turnaround ? `${turnaround.avgDays.toFixed(1)} days` : '—'],
    ]} />
  );
}

export function Money({ data, now }: { data: InsightData; now: number }) {
  const p = paymentBreakdown(data.regs);
  return (
    <div className="panel-grid">
      <Panel title="Registrations, last 8 weeks"><Bars rows={weeklyRegistrations(data.regs, now)} /></Panel>
      <Panel title="Payment status">
        <Bars rows={[['Verified', p.verified, 'good'], ['Submitted, awaiting review', p.submitted, 'warn'], ['Unpaid', p.unpaid, 'bad'], ['Rejected', p.rejected, 'bad']]} />
      </Panel>
    </div>
  );
}

export function Compliance({ data }: { data: InsightData }) {
  const docs = docCompliance(data.regs, data.climbs).filter((d) => d.required > 0);
  return (
    <Panel title="Required document compliance">
      {docs.length === 0 ? none('No climb requires documents.') : (
        <ul className="bar-rows">
          {docs.map((d) => (
            <li key={d.label}>
              <span className="bar-label">{d.label} uploaded</span>
              <span className="bar-track"><span className="bar-fill is-good" style={{ width: `${(d.done / d.required) * 100}%` }} /></span>
              <b>{d.done}/{d.required}</b>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function Attention({ data, now }: { data: InsightData; now: number }) {
  const overdue = overdueUnpaid(data.regs, now);
  const drafts = staleDrafts(data.climbs, now);
  const oldest = oldestPending(data.regs);
  const { submitted, unpaid } = paymentBreakdown(data.regs);
  const pending = data.regs.filter((r) => r.status === 'pending').length;
  return (
    <>
    <AdminStats items={[
      ['Payments to review', String(submitted), submitted > 0, '/admin/registrations?payment=submitted'],
      ['Unpaid registrations', String(unpaid), false, '/admin/registrations?payment=unpaid'],
      ['Pending confirmation', String(pending), pending > 0, '/admin/registrations?status=pending'],
      ['Old draft climbs', String(drafts.length), drafts.length > 0],
    ]} />
    <div className="panel-grid">
      <Panel title="Oldest unpaid or rejected">
        {overdue.length === 0 ? none('Nothing overdue.') : (
          <DataTable caption="Oldest unpaid or rejected" head={['Name', 'Climb', 'Days']} num={['Days']}>
            {overdue.map(({ reg, ageDays }) => <tr key={reg.id}><th scope="row"><Link to={`/admin/climbs/${reg.climbId}`}>{reg.name}</Link></th><td>{reg.title}</td><td className="num">{ageDays}</td></tr>)}
          </DataTable>
        )}
      </Panel>
      <Panel title="Climbs in draft for 30+ days">
        {drafts.length === 0 ? none('No old drafts.') : <DataTable caption="Climbs in draft for 30+ days" head={['Climb', 'Days']} num={['Days']}>{drafts.map(({ climb, ageDays }) => <tr key={climb.id}><th scope="row"><Link to={`/admin/climbs/${climb.id}`}>{climb.title || 'Untitled'}</Link></th><td className="num">{ageDays}</td></tr>)}</DataTable>}
      </Panel>
      <Panel title="Oldest pending registration">
        {oldest ? <p><Link to={`/admin/climbs/${oldest.climbId}`}>{oldest.name}</Link> for <strong>{oldest.title}</strong>, waiting since {when(oldest.createdAt)}.</p> : none('No pending registrations awaiting action.')}
      </Panel>
    </div>
    </>
  );
}

export function Notices({ types }: { types: string[] | null }) {
  if (!types) return <p role="alert">Couldn’t load the notifications.</p>;
  return types.length ? <Bars rows={noticeVolume(types).map(([type, n]) => [plainName(type), n])} /> : none('No notifications.');
}
