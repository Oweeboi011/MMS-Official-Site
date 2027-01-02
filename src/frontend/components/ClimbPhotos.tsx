import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Photo } from '../data/eventPhotos';

// #138: a climb's or event's photos; tap for a full-screen view (← → to browse; Close closes).
export default function ClimbPhotos({ photos: all, title }: { photos: Photo[]; title: string }) {
  const [openUrl, setOpenUrl] = useState(''); // by link, not position: a photo that fails to load shifts the rest
  const [failed, setFailed] = useState<string[]>([]); // links to other sites expire: drop them, never show a broken box
  const photos = all.filter((p) => !failed.includes(p.url));
  const open = photos.findIndex((p) => p.url === openUrl);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (openUrl) close.current?.focus(); }, [openUrl]);
  if (!photos.length) return null;
  const step = (by: number) => setOpenUrl(photos[(open + by + photos.length) % photos.length].url);
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
  };
  return (
    <section className="climb-block no-print" aria-labelledby="climb-photos">
      <h2 id="climb-photos">Photos</h2>
      <div className="photo-grid">
        {photos.map(({ url, caption }, i) => (
          <div key={url}>
            <button type="button" onClick={() => setOpenUrl(url)} aria-label={`Open photo ${i + 1} of ${photos.length}` + (caption ? `: ${caption}` : '')}>
              <img src={url} alt="" loading="lazy" onError={() => setFailed((f) => [...f, url])} />
            </button>
            {caption && <small>{caption}</small>}
          </div>
        ))}
      </div>
      {open >= 0 && (
        // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- arrow keys from the buttons inside bubble up here
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={`${title} photo ${open + 1} of ${photos.length}`} onKeyDown={onKey}>
          <img src={photos[open].url} alt={photos[open].caption || `${title}, ${open + 1} of ${photos.length}`} />
          <div className="lightbox-bar">
            {photos.length > 1 && <button type="button" className="btn" onClick={() => step(-1)} aria-label="Previous photo">‹</button>}
            <button ref={close} type="button" className="btn btn-primary" onClick={() => setOpenUrl('')}>Close</button>
            <a className="btn" href={photos[open].url} target="_blank" rel="noopener noreferrer">Full size<span className="sr-only"> (opens in new tab)</span></a>
            {photos.length > 1 && <button type="button" className="btn" onClick={() => step(1)} aria-label="Next photo">›</button>}
          </div>
        </div>
      )}
    </section>
  );
}
