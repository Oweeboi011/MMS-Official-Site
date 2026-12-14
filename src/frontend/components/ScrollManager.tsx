import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

// Scrolls to the #hash target after route changes (e.g. /#faq from another page), otherwise to the top.
// Navigations with state.keepScroll (e.g. typing in search) stay put.
export default function ScrollManager() {
  const { pathname, hash, key, state } = useLocation();
  const keepScroll = (state as { keepScroll?: boolean } | null)?.keepScroll === true;

  useEffect(() => {
    if (keepScroll) return;
    if (hash) {
      // Lazy sections (e.g. the inquiry form) may mount a moment later: retry for about a second.
      let tries = 0;
      let frame = 0;
      const find = () => {
        const el = document.getElementById(hash.slice(1));
        if (el) el.scrollIntoView?.();
        else if (tries++ < 60) frame = requestAnimationFrame(find);
      };
      frame = requestAnimationFrame(find);
      return () => cancelAnimationFrame(frame);
    } else {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, key, keepScroll]);

  return null;
}
