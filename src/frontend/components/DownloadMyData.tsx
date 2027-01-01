import { useState } from 'react';
import { myDataFile } from '../data/myData';
import { downloadFile } from '../lib/download';
import { loadMyData } from '../services/myData';

export default function DownloadMyData({ uid }: { uid: string }) {
  const [state, setState] = useState({ busy: false, done: false, error: '' });
  const download = async () => {
    setState({ busy: true, done: false, error: '' });
    try {
      downloadFile('my-mms-data.json', [myDataFile(await loadMyData(uid), new Date())], 'application/json');
      setState({ busy: false, done: true, error: '' });
    } catch (e) {
      setState({ busy: false, done: false, error: `Not downloaded: ${(e as Error).message}` });
    }
  };
  return (
    <section className="register-section aside-card" aria-labelledby="my-data">
      <h2 id="my-data">Your data</h2>
      <p className="climb-muted">One file with your account, details, registrations, payments, orders, notifications and MMS gear you hold. It holds health and contact details: keep it private.</p>
      <div><button type="button" className="btn" disabled={state.busy} onClick={() => void download()}>{state.busy ? 'Preparing…' : 'Download my data'}</button></div>
      {state.done && <p role="status" className="form-saved">Downloaded.</p>}
      {state.error && <p role="alert" className="field-error">{state.error}</p>}
    </section>
  );
}
