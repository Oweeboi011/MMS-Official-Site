import { useEffect, useState } from 'react';
import { duplicateNotice } from '../data/duplicateNotice';
import { findDuplicateAccounts } from '../services/duplicateAccount';
import { useAccount } from '../services/useAccount';

const seenKey = (uid: string) => `mms.dupCheck.${uid}`;

// Checks once per session per account; Dismiss hides it until the next sign-in session.
export default function DuplicateAccountNotice() {
  const state = useAccount();
  const uid = state.status === 'signedIn' ? state.account.uid : '';
  const [text, setText] = useState('');
  useEffect(() => {
    if (!uid || sessionStorage.getItem(seenKey(uid))) return;
    sessionStorage.setItem(seenKey(uid), '1');
    findDuplicateAccounts().then((m) => setText(duplicateNotice(m)), () => undefined); // best effort: never blocks the page
  }, [uid]);
  if (!text) return null;
  return (
    <div className="dupe-account-notice" role="status">
      <p className="dupe-tag">{text}</p>
      <button type="button" className="btn" onClick={() => setText('')}>Dismiss</button>
    </div>
  );
}
