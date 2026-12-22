import { Link } from 'react-router-dom';
import { useAccount } from '../services/useAccount';
import { useBoards } from './MemberLeaderboards';

// On the upcoming climbs page: this year's top 3 climbers for signed-in members, linking to the full leaderboards.
export default function LeaderboardTeaser() {
  const state = useAccount();
  const { doc } = useBoards(state.status === 'signedIn');
  const top = doc?.periods.year[0]?.leaders.slice(0, 3) ?? [];
  if (!top.length) return null;
  return (
    <aside className="section page-section" aria-label="Top climbers this year"><div className="shell">
      <p><strong>Most climbs this year:</strong> {top.map((l) => `${l.name} (${l.count})`).join(' · ')}. <Link to="/community/leaderboards">See all leaderboards</Link></p>
    </div></aside>
  );
}
