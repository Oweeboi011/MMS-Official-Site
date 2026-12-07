import { useCallback, useEffect, useRef, useState } from 'react';
import { lastChange, mergeMessages, nextReaction, pollDelay, type Message, type Reaction } from '../data/chat';
import type { Account } from './auth';
import { editMessage, loadChanged, loadLatest, react, removeMessage, sendMessage } from './chat';

export interface ChatRoomState {
  messages: Message[];
  loading: boolean;
  error: string;
  send: (text: string) => Promise<boolean>;
  edit: (id: string, text: string) => void;
  remove: (m: Message) => void;
  toggleReaction: (m: Message, emoji: Reaction) => void;
}

const SKEW_MS = 5_000; // re-read a little behind the newest change, in case clocks or writes land out of order

// One room's messages: the newest page, then polls for anything written since (4 s busy, 15 s quiet, paused when hidden).
export function useChatRoom(roomId: string, account: Account): ChatRoomState {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const cursor = useRef(0);
  const lastNew = useRef(0);

  const pull = useCallback(async () => {
    const fresh = await loadChanged(roomId, Math.max(0, cursor.current - SKEW_MS));
    if (fresh.length === 0) return;
    cursor.current = lastChange(fresh, cursor.current);
    lastNew.current = Date.now();
    setMessages((shown) => mergeMessages(shown, fresh));
  }, [roomId]);

  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      timer = setTimeout(() => {
        if (!live) return;
        const go = document.visibilityState === 'visible' ? pull() : Promise.resolve();
        go.catch(() => undefined).finally(() => { if (live) tick(); });
      }, pollDelay(Date.now() - lastNew.current));
    };
    loadLatest(roomId).then((list) => {
      if (!live) return;
      cursor.current = lastChange(list, 0); // server time from the messages, never this device's clock
      lastNew.current = Date.now();
      setMessages(list);
      setLoading(false);
      tick();
    }, () => { if (live) { setError('Could not open this chat.'); setLoading(false); } });
    return () => { live = false; clearTimeout(timer); };
  }, [roomId, pull]);

  const fail = (what: string) => () => setError(`Could not ${what}. Try again.`);
  const after = (p: Promise<unknown>, what: string) => { setError(''); p.then(() => pull(), fail(what)); };

  const send = useCallback(async (text: string) => {
    setError('');
    try {
      await sendMessage(roomId, account, text);
      await pull();
      return true;
    } catch {
      setError('Could not send. Try again.');
      return false;
    }
  }, [roomId, account, pull]);

  return {
    messages, loading, error, send,
    edit: (id, text) => after(editMessage(roomId, id, text), 'save the change'),
    remove: (m) => after(removeMessage(roomId, m.id, m.uid === account.uid), 'remove it'),
    toggleReaction: (m, emoji) => after(react(roomId, m.id, account.uid, nextReaction(m.reactions[account.uid], emoji)), 'react'),
  };
}
