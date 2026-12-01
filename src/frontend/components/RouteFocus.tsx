import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

const MAX_FRAMES = 60;

// After a page change, moves focus to the new h1 so keyboard and screen-reader users start at the top.
// Skips the first load, #hash links and in-page updates (state.keepScroll). Lazy pages: waits for the h1 to appear.
export default function RouteFocus() {
  const { pathname, hash, state } = useLocation();
  const keepScroll = (state as { keepScroll?: boolean } | null)?.keepScroll === true;
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (hash || keepScroll) return;
    let frame = 0;
    let id = 0;
    const tryFocus = () => {
      const h1 = document.querySelector('h1');
      if (h1) {
        h1.tabIndex = -1;
        h1.focus({ preventScroll: true });
      } else if (frame++ < MAX_FRAMES) id = requestAnimationFrame(tryFocus);
    };
    id = requestAnimationFrame(tryFocus);
    return () => cancelAnimationFrame(id);
  }, [pathname, hash, keepScroll]);

  return null;
}
