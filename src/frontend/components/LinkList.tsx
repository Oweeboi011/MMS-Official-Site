import { Link } from 'react-router-dom';
import GlossaryText from './GlossaryText';

export interface LinkItem { to: string; title: string; intro: string }

// Pages to go to next, as rows: title, one line, arrow; the whole row is the link (section pages, related pages).
export default function LinkList({ items, label }: { items: LinkItem[]; label: string }) {
  return (
    <ul className="link-list" aria-label={label}>
      {items.map((i) => (
        <li key={i.to}>
          <Link to={i.to}><strong>{i.title}</strong><span><GlossaryText text={i.intro} /></span><span className="link-arrow" aria-hidden="true">→</span></Link>
        </li>
      ))}
    </ul>
  );
}
