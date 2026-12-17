import { Link } from 'react-router-dom';
import type { Crumb } from '../data/workspace';

// Home › … › Page.
export default function Breadcrumbs({ parents, title }: { parents: Crumb[]; title: string }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        <li><Link to="/">Home</Link></li>
        {parents.map((c) => <li key={c.to}><Link to={c.to}>{c.label}</Link></li>)}
        <li aria-current="page">{title}</li>
      </ol>
    </nav>
  );
}
