import { useEffect, useRef, useState, type ReactNode } from 'react';

interface Jump { id: string; label: string }
const slug = (text: string) => `sec-${text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

// Panels are top-level <details> (summary title) or sections with an h2; each gets an id once it loads.
function readJumps(root: HTMLElement): Jump[] {
  const panels = [...root.querySelectorAll<HTMLElement>('details.register-section, section')]
    .filter((el) => (el.tagName === 'DETAILS' || [...el.children].some((c) => c.tagName === 'H2')) && !el.parentElement?.closest('details'));
  return panels.flatMap((el) => {
    const label = (el.querySelector(':scope > summary strong, :scope > summary, :scope > h2')?.textContent ?? '').split('(')[0].trim(); // drop counts like "(3)"
    if (!label) return [];
    if (!el.id) el.id = slug(label);
    return [{ id: el.id, label }];
  });
}

// Jumping to a folded panel opens it.
const open = (id: string) => { const el = document.getElementById(id); if (el instanceof HTMLDetailsElement) el.open = true; };

// A long page of panels gets one sticky row of jump links, instead of scrolling past every panel to reach one.
export default function SectionNav({ label, children }: { label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [jumps, setJumps] = useState<Jump[]>([]);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const refresh = () => setJumps((old) => {
      const next = readJumps(el);
      return next.map((j) => j.id).join() === old.map((j) => j.id).join() ? old : next;
    });
    refresh();
    const watch = new MutationObserver(refresh);
    watch.observe(el, { childList: true, subtree: true });
    return () => watch.disconnect();
  }, []);
  return (
    <>
      {jumps.length > 2 && (
        <nav className="section-nav" aria-label={label}>
          {jumps.map((j) => <a key={j.id} className="chip" href={`#${j.id}`} onClick={() => open(j.id)}>{j.label}</a>)}
        </nav>
      )}
      <div ref={root} className="has-section-nav">{children}</div>
    </>
  );
}
