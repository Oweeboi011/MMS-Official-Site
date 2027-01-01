import { useState } from 'react';
import { facebookGroups } from '../data/facebookPost';
import { useSiteSettings } from '../services/useSiteData';

// Admins only: a ready-made post to paste in the MMS Facebook groups.
export default function FacebookPost({ text: ready }: { text: string }) {
  const [edited, setEdited] = useState<string | null>(null); // kept when the ready text changes underneath (readable address)
  const text = edited ?? ready;
  const [status, setStatus] = useState('');
  const groups = facebookGroups(useSiteSettings().facebookGroups);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text); // missing in some in-app browsers
      setStatus('Copied. Open a group, paste it in a new post and check the preview.');
    } catch {
      setStatus('Couldn’t copy. Select the text above and copy it.');
    }
  };
  return (
    <section className="aside-card no-print" aria-labelledby="fb-post-title">
      <h2 id="fb-post-title">Post to Facebook groups</h2>
      <label htmlFor="fb-post-text" className="climb-muted">Change the text if you like, copy it, then paste it in each group.</label>
      <div className="rich-input"><textarea id="fb-post-text" rows={10} value={text} onChange={(e) => setEdited(e.target.value)} /></div>
      <div className="share-climb">
        <button type="button" className="btn btn-primary" onClick={() => void copy()}>Copy post</button>
        {groups.map((g) => <a key={g.url} className="btn" href={g.url} target="_blank" rel="noopener noreferrer">Open {g.name}<span className="sr-only"> (opens in new tab)</span></a>)}
        <p className="share-status" role="status">{status}</p>
      </div>
    </section>
  );
}
