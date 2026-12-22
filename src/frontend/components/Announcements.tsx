import { Link } from 'react-router-dom';
import { useAnnouncements } from '../services/useSiteData';
import RichText from './RichText';

interface Props {
  // Show only the latest N (home page preview); omit for the full list.
  limit?: number;
}

export default function Announcements({ limit }: Props) {
  const items = useAnnouncements(limit);
  if (limit && !items.length) return null; // home: no section until there is real news
  return (
    <section className="section" id="announcements">
      <div className="shell">
        <div className="section-head">
          <div><div className="eyebrow" style={{ color: 'var(--red-ink)' }}>Announcements</div><h2>{limit ? 'Latest from MMS.' : 'All announcements.'}</h2></div>
          <p>Climb updates, training schedules, outreach calls, and organization news.</p>
        </div>
        {!items.length && <p className="climb-muted">No announcements yet. New climbs and training dates are on the <Link to="/activities/calendar">calendar</Link>.</p>}
        <div className="news-grid">
          {items.map((a) => (
            <article className="news-card" key={a.date + a.title}>
              <div className="news-meta"><span className={`news-tag tag-${a.category.toLowerCase()}`}>{a.category}</span><time>{a.date}</time></div>
              <h3>{a.title}</h3>
              <p><RichText text={a.summary} /></p>
              {a.link && <Link className="text-link" to={a.link}>See details →</Link>}
            </article>
          ))}
        </div>
        {limit && (
          <div className="section-actions">
            <Link className="text-link" to="/media/news">All announcements →</Link>
            <Link className="text-link" to="/surveys">Take a survey →</Link>
          </div>
        )}
      </div>
    </section>
  );
}
