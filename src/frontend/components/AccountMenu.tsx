import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { accountLinks, type AccountLink } from '../data/accountLinks';
import { readAdminHint, readClimbsHint, readExecomHint, readMemberHint, readOfficerHint, readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';
import { useWhatsNewDot } from '../services/useWhatsNewDot';
import SignOutButton from './SignOutButton';

// Personal pages first; officer and admin tools under a Workspace label, so the two don't blur together.
const personal = (to: string) => to.startsWith('/account') || to === '/chat';
const groups = (links: AccountLink[]): [string, AccountLink[]][] =>
  [['', links.filter((l) => personal(l.to))], ['Workspace', links.filter((l) => !personal(l.to))]];

// "My account" in the header: every account page in one place, then Sign out.
export default function AccountMenu({ pathname }: { pathname: string }) {
  const admin = useSyncExternalStore(subscribeSignedInHint, readAdminHint, () => false);
  const climbs = useSyncExternalStore(subscribeSignedInHint, readClimbsHint, () => false);
  const officer = useSyncExternalStore(subscribeSignedInHint, readOfficerHint, () => false);
  const execom = useSyncExternalStore(subscribeSignedInHint, readExecomHint, () => false);
  const member = useSyncExternalStore(subscribeSignedInHint, readMemberHint, () => false);
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const fresh = useWhatsNewDot(signedIn, pathname);
  const [open, setOpen] = useState(false);
  const [route, setRoute] = useState(pathname);
  const box = useRef<HTMLDivElement>(null);
  if (route !== pathname) { // close after navigating (adjusted during render)
    setRoute(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown); };
  }, [open]);
  const inAccount = pathname.startsWith('/account') || pathname.startsWith('/admin');
  return (
    <div className="account-menu" ref={box}>
      <button type="button" className="nav-search nav-account" aria-expanded={open} aria-controls="account-menu" aria-current={inAccount ? 'page' : undefined} onClick={() => setOpen((o) => !o)}>
        My account{fresh && <span className="new-dot"><span className="sr-only"> (new update)</span></span>} <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul id="account-menu" className="account-menu-list" aria-label="My account pages">
          {groups(accountLinks({ admin, officer, execom, climbs, member })).map(([group, links]) => links.map((l, i) => (
            <li key={l.to} className={group && i === 0 ? 'is-split' : undefined}>
              {group && i === 0 && <span className="menu-group">{group}</span>}
              <Link to={l.to} aria-current={pathname === l.to ? 'page' : undefined}>{l.label}{fresh && l.to === '/account/whats-new' && <span className="new-dot"><span className="sr-only"> (new)</span></span>}</Link>
            </li>
          )))}
          <li className="is-split"><SignOutButton /></li>
        </ul>
      )}
    </div>
  );
}
