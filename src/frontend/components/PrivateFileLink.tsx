import { useState, type ReactNode } from 'react';
import { privateFileBlobUrl } from '../services/privateFiles';

// A receipt or document link that opens only for its owner and admins (fetched signed in, never a token link).
export default function PrivateFileLink({ url, children }: { url: string; children: ReactNode }) {
  const [state, setState] = useState({ busy: false, error: '' });
  const open = async () => {
    const tab = window.open('', '_blank'); // opened on the click, so pop-up blockers allow it
    setState({ busy: true, error: '' });
    try {
      const blobUrl = await privateFileBlobUrl(url);
      if (tab) tab.location.href = blobUrl;
      else window.location.assign(blobUrl);
      setState({ busy: false, error: '' });
    } catch (e) {
      tab?.close();
      setState({ busy: false, error: `Couldn’t open the file: ${(e as Error).message}` });
    }
  };
  return (
    <>
      <button type="button" className="link-button" disabled={state.busy} onClick={() => void open()}>{state.busy ? 'Opening…' : children}</button>
      {state.error && <span role="alert"> {state.error}</span>}
    </>
  );
}
