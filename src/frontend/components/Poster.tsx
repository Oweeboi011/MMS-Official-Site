import { useState, type ReactNode } from 'react';

// A climb's or event's whole poster, after its About text (owner ask 2026-12-09, 2027-01-02); full size in a new tab.
export default function Poster({ src, title, fallback = null }: { src?: string; title: string; fallback?: ReactNode }) {
  const [failed, setFailed] = useState(''); // links to other sites expire: never show a broken box
  if (!src) return null;
  if (failed === src) return fallback;
  return (
    <section className="section page-section climb-poster" aria-label="Poster">
      <a href={src} target="_blank" rel="noopener noreferrer"><img src={src} alt={`Poster: ${title} (opens full size in a new tab)`} loading="lazy" onError={() => setFailed(src)} /></a>
    </section>
  );
}
