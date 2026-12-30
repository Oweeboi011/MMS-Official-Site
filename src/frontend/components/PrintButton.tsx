import { useEffect } from 'react';

// Folded sections print open, from this button or the browser's own print menu, and fold back afterwards.
function useUnfoldedPrint() {
  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const unfold = () => {
      opened = [...opened, ...document.querySelectorAll<HTMLDetailsElement>('.climb-main details:not([open])')];
      for (const d of opened) d.open = true;
    };
    const fold = () => {
      for (const d of opened) d.open = false;
      opened = [];
    };
    window.addEventListener('beforeprint', unfold);
    window.addEventListener('afterprint', fold);
    return () => { window.removeEventListener('beforeprint', unfold); window.removeEventListener('afterprint', fold); };
  }, []);
}

// Images below the fold load late: fetch them first, but never hold the print for long.
async function loadImages() {
  const late = [...document.querySelectorAll<HTMLImageElement>('.climb-page img')].filter((i) => !i.complete && !i.closest('.no-print'));
  for (const i of late) i.loading = 'eager';
  await Promise.race([Promise.allSettled(late.map((i) => i.decode())), new Promise((done) => { setTimeout(done, 4000); })]);
}

// A climb's or calendar event's page as paper or PDF; private sections carry `no-print`.
export default function PrintButton() {
  useUnfoldedPrint();
  return <button type="button" className="btn" onClick={() => void loadImages().then(() => window.print())}>Print or save as PDF</button>;
}
