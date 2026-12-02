import { NavLink } from 'react-router-dom';
import { accountLinks } from '../data/accountLinks';
import { hasContentRights } from '../data/contentRights';
import { canUseTasks } from '../data/tasks';
import { useAccount } from '../services/useAccount';

// Tabs on every account page: the same pages, names and order as the My account menu (Admin stays in the menu).
export default function AccountTabs() {
  const state = useAccount();
  const person = state.status === 'signedIn' ? { role: state.account.role, groups: state.account.groups ?? [] } : null;
  const officer = person !== null && (hasContentRights(person) || canUseTasks(person));
  const links = accountLinks({ admin: false, officer }).filter((l) => person !== null || l.to !== '/account/chat');
  return (
    <nav className="account-tabs" aria-label="My account">
      {links.map((t) => <NavLink key={t.to} to={t.to} end>{t.label}</NavLink>)}
    </nav>
  );
}
