import { lazy, Suspense, type CSSProperties } from 'react';
import { useLocation } from 'react-router-dom';
import { asset } from '../lib/asset';
import { hasWorkspaceBar, isToolPath, trailFor, type Crumb } from '../data/breadcrumbs';
import Breadcrumbs from './Breadcrumbs';
import { useDocumentMeta } from './useDocumentMeta';

const WorkspaceNav = lazy(() => import('./Workspace'));
const WorkspaceCrumbs = lazy(() => import('./Workspace').then((m) => ({ default: m.WorkspaceCrumbs })));

interface Props {
  eyebrow: string;
  title: string;
  intro: string;
  image: string;
  here?: string; // the page's own crumb when it differs from the title
  trail?: Crumb[]; // parents between Home and this page; default from the path (section, workspace tab, My account)
  compact?: boolean; // tool pages (account, admin): the work comes first, the photo stays as a banner
}

// Home › … › Page on every page that sits in a group; detail pages pass their own trail.
function Trail({ title, trail, tool }: { title: string; trail?: Crumb[]; tool: boolean }) {
  const { pathname } = useLocation();
  if (trail) return <Breadcrumbs parents={trail} title={title} />;
  if (tool) return <Suspense fallback={null}><WorkspaceCrumbs title={title} /></Suspense>;
  const parents = trailFor(pathname);
  return parents && pathname !== '/' ? <Breadcrumbs parents={parents} title={title} /> : null;
}

export default function PageHero({ eyebrow, title, intro, image, compact, trail, here }: Props) {
  useDocumentMeta(title, intro);
  const { pathname } = useLocation();
  return (
    <>
      <header className={`hero page-hero${compact ? ' page-hero--compact' : ''}`} style={{ '--hero-image': `url("${asset(image)}")` } as CSSProperties}>
        <div className="shell hero-content">
          <Trail title={here ?? title} trail={trail} tool={isToolPath(pathname)} />
          <div className="eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          <p className="hero-copy">{intro}</p>
        </div>
      </header>
      {hasWorkspaceBar(pathname) && <Suspense fallback={null}><WorkspaceNav /></Suspense>}
    </>
  );
}
