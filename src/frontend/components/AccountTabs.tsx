import { NavLink } from 'react-router-dom';
import { accountTabLinks } from '../data/accountLinks';

// Tabs on every account page: the person's own pages, named as in the My account menu (which also holds the officer tools).
export default function AccountTabs() {
  return (
    <nav className="account-tabs" aria-label="My account">
      {accountTabLinks().map((t) => <NavLink key={t.to} to={t.to} end>{t.label}</NavLink>)}
    </nav>
  );
}
