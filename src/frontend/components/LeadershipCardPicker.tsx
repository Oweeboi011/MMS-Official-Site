import { useEffect, useState } from 'react';
import { loadCurrentOfficers } from '../services/publicData';
import { myLeadershipCard, setLeadershipCard } from '../services/profilePhoto';

type Card = { id: string; label: string };

// Officers pick their own Leadership card; picking it is their consent to show their photo there publicly.
export default function LeadershipCardPicker({ uid }: { uid: string }) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [card, setCard] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    void loadCurrentOfficers().then((rows) => setCards((rows ?? []).map((r) => ({ id: String(r.id), label: `${String(r.name)} · ${String(r.role)}` }))), () => setCards([]));
    myLeadershipCard(uid).then(setCard, () => setCard(''));
  }, [uid]);
  if (!cards?.length) return null;
  const pick = (id: string) => {
    setCard(id);
    setMessage('');
    setLeadershipCard(uid, id).then(() => setMessage(id ? 'Saved. Your photo shows on the Leadership page within a minute.' : 'Saved. Your photo is off the Leadership page.'), (e: Error) => setMessage(`Not saved: ${e.message}`));
  };
  return (
    <div className="editor-field">
      <label htmlFor="d-card">Show my photo on the public Leadership page</label>
      <select id="d-card" value={card} onChange={(e) => pick(e.target.value)}>
        <option value="">No, keep it private</option>
        {cards.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
      </select>
      <small>Pick your own card. Anyone visiting the site will see your photo there.</small>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
