import { type KeyboardEvent, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { asset } from '../lib/asset';
import { openNotifications } from '../lib/notificationsModal';
import { readSignedInHint, signedInHintStorageUnavailable, subscribeSignedInHint } from '../lib/signedInHint';
import AccountMenu from './AccountMenu';
import { sectionPath, sitemap, type SiteSection } from '../data/sitemap';
import { useSiteSettings } from '../services/useSiteData';
import { firebaseConfigured } from '../services/firebaseEnv';

function SectionMenu({ label, sections, active }: { label: string; sections: SiteSection[]; active: string }) {
  const details = useRef<HTMLDetailsElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    if (details.current) details.current.open = false;
  }, [pathname]);
  if (!sections.length) return null;
  const isActive = sections.some((section) => section.slug === active);
  const closeOnEscape = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape' && details.current) details.current.open = false;
  };
  return (
    <li>
      <details ref={details} className={isActive ? 'nav-group is-active' : 'nav-group'}>
        <summary onKeyDown={closeOnEscape}>{label}</summary>
        <div className="nav-dropdown">
          {sections.map((section) => (
            <Link key={section.slug} to={sectionPath(section)} aria-current={active === section.slug ? 'page' : undefined} onClick={() => {
              if (details.current) details.current.open = false;
            }} onKeyDown={closeOnEscape}>
              {section.label}
            </Link>
          ))}
        </div>
      </details>
    </li>
  );
}

// Which top-nav item is current: the section under the viewport on the home page, else the subpage's section.
function useActiveSection() {
  const { pathname } = useLocation();
  const [spied, setSpied] = useState('home');

  useEffect(() => {
    if (pathname !== '/' || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setSpied(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    ['home', ...sitemap.map((s) => s.slug)].forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [pathname]);

  if (pathname === '/') return spied;
  return sitemap.find((s) => pathname === `/${s.slug}` || pathname.startsWith(`/${s.slug}/`))?.slug ?? '';
}

// Notifications, Chats and the account menu (or Sign in), from the session hint.
function AccountLinks({ pathname }: { pathname: string }) {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const [recoveryFailed, setRecoveryFailed] = useState(false);
  useEffect(() => {
    if (!firebaseConfigured || !signedInHintStorageUnavailable()) return undefined;
    let active = true;
    let stop: (() => void) | undefined;
    void import('../services/auth').then(({ watchAccount }) => {
      if (active) stop = watchAccount(
        () => { if (active) setRecoveryFailed(false); },
        () => { if (active) setRecoveryFailed(true); },
      );
    }).catch(() => { if (active) setRecoveryFailed(true); });
    return () => { active = false; stop?.(); };
  }, []);
  return (
    <>
    {recoveryFailed && <p role="alert">Could not restore your sign-in. <Link to="/account/sign-in">Open sign in to retry</Link>.</p>}
    {signedIn && <button type="button" className="nav-search nav-account nav-bell" aria-label="Notifications" onClick={openNotifications}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg></button>}
    {signedIn && <Link className="nav-search nav-account nav-bell nav-chat" to="/chat" aria-label="Chats" aria-current={pathname === '/chat' ? 'page' : undefined}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.8 7L4 20.5 5.4 16A8 8 0 1 1 21 12z" /></svg></Link>}
    {signedIn
      ? <AccountMenu pathname={pathname} />
      : <Link className="nav-search nav-account" to="/account/sign-in" aria-current={pathname === '/account/sign-in' ? 'page' : undefined}>Sign in</Link>}
    </>
  );
}

export default function Nav() {
  const active = useActiveSection();
  const { previewNotice } = useSiteSettings();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const about = sitemap.find((section) => section.slug === 'about');
  const training = sitemap.find((section) => section.slug === 'training');
  const membership = sitemap.find((section) => section.slug === 'membership');

  // The nav is fixed; it turns solid once the page scrolls past the hero's top edge.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <nav className={`nav${scrolled ? ' is-scrolled' : ''}`} aria-label="Primary navigation">
      {previewNotice && <p className="preview-banner" role="note">{previewNotice}</p>}
      <div className="shell nav-inner">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            <img src={asset('/icons/logo-192.webp')} alt="" />
          </span>
          <span className="brand-name">MMS<small>Established 1994</small></span>
        </Link>
        <ul className="desktop-links">
          <li><Link to="/" aria-current={active === 'home' ? 'true' : undefined}>Home</Link></li>
          {about && <li><Link to={sectionPath(about)} aria-current={active === about.slug ? 'true' : undefined}>About MMS</Link></li>}
          <SectionMenu label="Climbs &amp; Events" sections={sitemap.filter((section) => section.slug === 'activities' || section.slug === 'explore')} active={active} />
          {training && <li><Link to={sectionPath(training)} aria-current={active === training.slug ? 'true' : undefined}>Training</Link></li>}
          <SectionMenu label="Community" sections={sitemap.filter((section) => section.slug === 'community' || section.slug === 'media')} active={active} />
          {membership && <li><Link to="/membership/join" aria-current={active === membership.slug ? 'true' : undefined}>Join</Link></li>}
        </ul>
        <Link className="nav-search" to="/search" aria-label="Search the site" aria-current={pathname === '/search' ? 'page' : undefined}>Search</Link>
        <AccountLinks pathname={pathname} />
      </div>
    </nav>
  );
}
