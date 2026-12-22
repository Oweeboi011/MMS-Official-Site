import type { LeaderProfile } from '../data/memberLeaderboard';
import Avatar from './Avatar';
import Modal from './Modal';

// What a member sees on clicking a name on the leaderboards: stage, batch, counts and recent climbs (no contact details).
export default function LeaderProfilePeek({ p, onClose }: { p: LeaderProfile; onClose: () => void }) {
  const stats: [string, number][] = [['Climbs joined', p.climbs], ['Climbs led', p.led], ['Training', p.trained], ['Outreach', p.outreach], ['Talks', p.talks], ['Mountains', p.mountains]];
  return (
    <Modal title={p.name} narrow onClose={onClose}>
      <p className="li-row"><Avatar uid={p.uid} name={p.name} size="large" /><span>{[p.stage, p.batch && `Batch ${p.batch}`].filter(Boolean).join(' · ')}</span></p>
      <ul className="admin-stats">{stats.map(([label, n]) => <li key={label}><strong>{n}</strong><span>{label}</span></li>)}</ul>
      <h3>Recent climbs</h3>
      {p.recent.length ? <ul className="plain-list">{p.recent.map((c, i) => <li key={`${c.title}${i}`}>{c.title}{c.date && <span className="climb-muted"> · {c.date}</span>}</li>)}</ul> : <p className="climb-muted">None on record yet.</p>}
    </Modal>
  );
}
