import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { accountLinks } from '../data/accountLinks';
import { readAdminHint, readClimbsHint, readExecomHint, readMemberHint, readOfficerHint, subscribeSignedInHint } from '../lib/signedInHint';
import SignOutButton from './SignOutButton';

// "My account" in the header: every account page in one place, then Sign out.
export default function AccountMenu({ pathname }: { pathname: string }) {
  const admin = useSyncExternalStore(subscribeSignedInHint, readAdminHint, () => false);
  const climbs = useSyncExternalStore(subscribeSignedInHint, readClimbsHint, () => false);
  const officer = useSyncExternalStore(subscribeSignedInHint, readOfficerHint, () => false);
  const execom = useSyncExternalStore(subscribeSignedInHint, readExecomHint, () => false);
  const member = useSyncExternalStore(subscribeSignedInHint, readMemberHint, () => false);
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
        My account <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <ul id="account-menu" className="account-menu-list" aria-label="My account pages">
          {accountLinks({ admin, officer, execom, climbs, member }).map((l) => <li key={l.to}><Link to={l.to} aria-current={pathname === l.to ? 'page' : undefined}>{l.label}</Link></li>)}
          <li className="is-split"><SignOutButton /></li>
        </ul>
      )}
    </div>
  );
}
