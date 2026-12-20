import { useEffect, useState } from 'react';
import { privateFileBlob } from '../services/privateFiles';
import PrivateFileLink from './PrivateFileLink';

type State = { status: 'loading' } | { status: 'image'; src: string } | { status: 'other' } | { status: 'error'; message: string };

// A private receipt or document shown in place: photos inline; PDFs and Word files open in a new tab (the CSP
// doesn't allow embedding them).
export default function PrivateFilePreview({ url, label }: { url: string; label: string }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  useEffect(() => {
    let src = '';
    let live = true;
    privateFileBlob(url).then((blob) => {
      if (!live) return;
      if (!blob.type.startsWith('image/')) return setState({ status: 'other' });
      src = URL.createObjectURL(blob);
      setState({ status: 'image', src });
    }, (e: Error) => live && setState({ status: 'error', message: e.message }));
    return () => { live = false; if (src) URL.revokeObjectURL(src); };
  }, [url]);
  if (state.status === 'loading') return <p role="status">Loading {label.toLowerCase()}…</p>;
  if (state.status === 'error') return <p role="alert">Couldn’t open the file: {state.message}</p>;
  if (state.status === 'other') return <p>This file can’t be shown here. <PrivateFileLink url={url}>Open {label.toLowerCase()} in a new tab</PrivateFileLink></p>;
  return <img className="file-preview" src={state.src} alt={label} />;
}
