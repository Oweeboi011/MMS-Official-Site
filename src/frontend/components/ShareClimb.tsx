import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import type { ClimbDetail } from '../data/climbDetail';
import { climbAudience, isTraining } from '../data/climbs';
import { asset } from '../lib/asset';
import { storyImage } from '../lib/storyImage';

const FILE_NAME = 'mms-climb-story.png';

// Drawn ahead of time: browsers open the share sheet only right after a tap, and drawing first used that up (iPhone).
// null while drawing; 'failed' when the logo or canvas let it down.
function useStoryFile({ title, dates, location, type }: ClimbDetail, url: string): File | null | 'failed' {
  const [file, setFile] = useState<File | null | 'failed'>(null);
  useEffect(() => {
    let live = true;
    const tagline = isTraining({ type }) ? 'TRAINING CLIMB · MEMBERS ONLY' : 'OPEN CLIMB · GUESTS WELCOME';
    storyImage({ tagline, title, dates, location, url }, asset('/mms-logo.png'))
      .then((blob) => { if (live) setFile(new File([blob], FILE_NAME, { type: 'image/png' })); }, () => { if (live) setFile('failed'); });
    return () => { live = false; };
  }, [title, dates, location, type, url]);
  return file;
}

// Save the image where the share sheet can't take files (desktop, some browsers): post it from the gallery.
function download(file: File) {
  const href = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href, download: FILE_NAME });
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 10_000);
}

// #185: phones get the share sheet (Messenger, Instagram story, Viber…); desktop gets Facebook + Copy link (no FB App ID).
export default function ShareClimb({ climb }: { climb: ClimbDetail }) {
  const [status, setStatus] = useState('');
  const url = window.location.origin + useLocation().pathname; // the climb page's own readable address
  const text = `${climb.title} · ${climb.dates} · ${climbAudience(climb)}`;
  const canShare = typeof navigator.share === 'function';
  const file = useStoryFile(climb, url);

  const share = () => navigator.share({ title: climb.title, text, url }).catch(() => undefined);
  const copy = () => navigator.clipboard.writeText(url).then(() => setStatus('Link copied.'), () => setStatus(`Copy this link: ${url}`));
  const story = () => {
    if (file === 'failed') return setStatus('Couldn’t make the story image on this device. Use Share… or Copy link instead.');
    if (!file) return setStatus('Preparing the image… tap again in a moment.');
    // Files only: with a title or text some apps (Instagram) share the text and drop the picture.
    if (!canShare || !navigator.canShare?.({ files: [file] })) {
      download(file);
      return setStatus('Image saved. Open Instagram, add a story and pick it from your photos.');
    }
    return navigator.share({ files: [file] }).then(() => setStatus(''), (e: unknown) => {
      if ((e as Error)?.name === 'AbortError') return setStatus(''); // closed the share sheet
      download(file);
      return setStatus('Sharing didn’t open, so the image was saved. Add it to your story from your photos.');
    });
  };

  return (
    <div className="share-climb" role="group" aria-labelledby="share-label">
      <span className="share-label" id="share-label">Share this climb</span>
      {canShare && <button type="button" className="btn btn-primary" onClick={() => void share()}>Share…</button>}
      <button type="button" className="btn" onClick={() => void story()}>{canShare ? 'Instagram story' : 'Story image'}</button>
      <a className="btn" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
      <button type="button" className="btn" onClick={() => void copy()}>Copy link</button>
      <p className="share-status" role="status">{status}</p>
    </div>
  );
}
