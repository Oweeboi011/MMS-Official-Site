import { useEffect, useState } from 'react';
import { facebookGroups } from '../data/facebookPost';
import { withSections, type PostSection } from '../data/facebookSections';
import { saveBlob } from '../lib/download';
import { useSiteSettings } from '../services/useSiteData';

const CHECK_FAILED = 'Couldn’t check for newer changes. Reload the page before you copy.';

// Admins only: a ready-made post to paste in the MMS Facebook groups. `refresh` re-reads the page's data on coming back to the tab.
export default function FacebookPost({ text: base, sections, poster, refresh }: { text: string; sections: PostSection[]; poster?: string; refresh?: () => Promise<void> }) {
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const included = (s: PostSection) => ticks[s.label] ?? s.on;
  const ready = withSections(base, sections.filter(included));
  const [edited, setEdited] = useState<{ text: string; from: string } | null>(null); // kept when the ready text changes underneath
  const text = edited?.text ?? ready;
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!refresh) return undefined;
    const back = () => {
      if (document.visibilityState !== 'visible') return;
      refresh().then(() => setStatus((s) => (s === CHECK_FAILED ? '' : s)), () => setStatus(CHECK_FAILED));
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [refresh]);
  const groups = facebookGroups(useSiteSettings().facebookGroups);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text); // missing in some in-app browsers
      setStatus('Copied. Open a group, paste it in a new post and check the preview.');
    } catch {
      setStatus('Couldn’t copy. Select the text above and copy it.');
    }
  };
  const [blocked, setBlocked] = useState(false); // a poster on another site can't be downloaded from here
  const savePoster = async (url: string) => {
    setStatus('Saving the poster…');
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      saveBlob(`mms-poster.${blob.type.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'}`, blob);
      setStatus('Poster saved. Add it to your post with Photo/video.');
    } catch {
      setBlocked(true);
      setStatus('Couldn’t save the poster. Press Open poster and save the picture from there.');
    }
  };
  return (
    <section className="aside-card no-print" aria-labelledby="fb-post-title">
      <h2 id="fb-post-title">Post to Facebook groups</h2>
      {sections.length > 0 && (
        <fieldset className="guests-editor" disabled={edited !== null}>
          <legend className="climb-muted">Include</legend>
          {sections.map((s) => (
            <label key={s.label} className="consent-check"><input type="checkbox" checked={included(s)} onChange={(e) => setTicks({ ...ticks, [s.label]: e.target.checked })} /> {s.label}</label>
          ))}
        </fieldset>
      )}
      <label htmlFor="fb-post-text" className="climb-muted">Change the text if you like, copy it, then paste it in each group.</label>
      <div className="rich-input"><textarea id="fb-post-text" rows={14} value={text} onChange={(e) => setEdited({ text: e.target.value, from: edited?.from ?? ready })} /></div>
      {edited && edited.from !== ready && <p role="alert" className="field-error">This page changed after you edited the text. Press Undo my changes to get the latest.</p>}
      <div className="share-climb">
        <button type="button" className="btn btn-primary" onClick={() => void copy()}>Copy post</button>
        {poster && !blocked && <button type="button" className="btn" onClick={() => void savePoster(poster)}>Save poster</button>}
        {poster && blocked && <a className="btn" href={poster} target="_blank" rel="noopener noreferrer">Open poster<span className="sr-only"> (opens in new tab)</span></a>}
        {edited !== null && <button type="button" className="btn" onClick={() => setEdited(null)}>Undo my changes</button>}
        {groups.map((g) => <a key={g.url} className="btn" href={g.url} target="_blank" rel="noopener noreferrer">Open {g.name}<span className="sr-only"> (opens in new tab)</span></a>)}
        <p className="share-status" role="status">{status}</p>
      </div>
    </section>
  );
}
