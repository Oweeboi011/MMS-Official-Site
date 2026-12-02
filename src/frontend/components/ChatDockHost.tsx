import { Suspense, lazy, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import { readSignedInHint, subscribeSignedInHint } from '../lib/signedInHint';

const ChatDock = lazy(() => import('./chat/ChatDock'));

// Loads the chat pop-up only for signed-in people on wide screens (phones use Chats in the menu), never on the Chats page.
export default function ChatDockHost() {
  const signedIn = useSyncExternalStore(subscribeSignedInHint, readSignedInHint, () => false);
  const [wide] = useState(() => window.matchMedia?.('(min-width: 760px)').matches ?? false);
  const { pathname } = useLocation();
  if (!signedIn || !wide || pathname === '/account/chat') return null;
  return <Suspense fallback={null}><ChatDock /></Suspense>;
}
