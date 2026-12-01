import AccountTabs from '../components/AccountTabs';
import ChatWorkspace from '../components/chat/ChatWorkspace';
import PageHero from '../components/PageHero';
import SignInForm from '../components/SignInForm';
import { useAccount } from '../services/useAccount';

// ADR 0014: committee chats and admin-made group chats, for signed-in people in them.
export default function ChatPage() {
  const state = useAccount();
  let body = <p role="status">Checking your sign-in…</p>;
  if (state.status === 'signedIn') body = <ChatWorkspace key={state.account.uid} account={state.account} />;
  else if (state.status !== 'loading') body = <><p>Sign in to see your chats.</p><SignInForm /></>;
  return (
    <>
      <PageHero compact eyebrow="Account" title="Chats" intro="Talk with your committee and the groups you’re in." image="/images/page-open-climbs.webp" />
      <main><section className="section page-section"><div className="shell register-shell"><AccountTabs />{body}</div></section></main>
    </>
  );
}
