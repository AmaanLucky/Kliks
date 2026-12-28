import { useCallback, useEffect, useRef, useState } from 'react';
import { sendLike } from '../api/images';
import { useLocalStorage } from './useLocalStorage';

const KEY = 'likesOnServer';

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is blocked or full; everything still works for this visit.
  }
};

// A random id made in the browser, so the server can count each visitor once without knowing who they are.
let visitor;
const visitorId = async () => {
  visitor ??= read('visitorId', null);
  if (visitor) return visitor;
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  write('visitorId', id);
  // Two tabs can get here together. Whichever wrote last wins in both, or one person would count twice.
  await new Promise((resolve) => setTimeout(resolve, 300));
  visitor = read('visitorId', null) ?? id;
  return visitor;
};

const counted = (state) => state?.startsWith('on') ?? false;
const unsure = (state) => state?.endsWith('?') ?? false;

/**
 * Likes are kept in this browser and sent to the server one at a time.
 *
 * `server` remembers, per photo, whether the count we hold includes this visitor: 'on' or 'off'.
 * A '?' is added while a change is being sent and only removed when the server confirms, so a lost
 * reply or a page closed too early is always sent again. Sending the same thing twice is harmless.
 */
export function useSharedLikes(ready, changeCount) {
  const [likes, setLikes] = useLocalStorage('likedPhotos', []);
  const [server, setServer] = useState(() => read(KEY, {}));
  const latest = useRef(server);
  const sending = useRef(false);
  const due = useRef(true); // on arrival and after a tap here; a tap in another tab is sent by that tab
  const failed = useRef(new Set());
  const [, retry] = useState(0);

  const record = useCallback((id, state) => {
    latest.current = { ...latest.current, [id]: state };
    write(KEY, latest.current);
    setServer(latest.current);
  }, []);

  useEffect(() => {
    if (!ready || !due.current || sending.current) return;
    const id = [...new Set([...likes, ...Object.keys(server)])].find(
      (x) => !failed.current.has(x) && (unsure(server[x]) || counted(server[x]) !== likes.includes(x)),
    );
    if (!id) {
      due.current = false;
      return;
    }

    const liked = likes.includes(id);
    sending.current = true;
    record(id, counted(server[id]) ? 'on?' : 'off?');
    visitorId()
      .then((me) => sendLike(id, liked, me))
      .catch(() => ({ error: 'offline' }))
      .then((result) => {
        sending.current = false;
        // The photo was deleted, so there is nothing left to say. Any other 404 is a server without likes yet.
        const gone = result.status === 404 && result.error === 'Image not found';
        if (result.error && !gone) {
          failed.current.add(id);
          retry((n) => n + 1); // move on to the next one
          return;
        }
        if (!gone) changeCount(id, () => result.likes);
        record(id, liked ? 'on' : 'off');
      });
  });

  useEffect(() => {
    const again = () => {
      due.current = true;
      failed.current.clear();
      retry((n) => n + 1);
    };
    // Another tab confirmed a like: this tab's count has to move with it.
    const onStorage = (e) => {
      if (e.key !== KEY || !e.newValue) return;
      const next = JSON.parse(e.newValue);
      Object.keys(next).forEach((id) => {
        const change = Number(counted(next[id])) - Number(counted(latest.current[id]));
        if (change) changeCount(id, (count) => count + change);
      });
      latest.current = next;
      setServer(next);
    };
    window.addEventListener('online', again);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('online', again);
      window.removeEventListener('storage', onStorage);
    };
  }, [changeCount]);

  const toggleLike = useCallback(
    (id) => {
      due.current = true;
      failed.current.clear();
      setLikes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    },
    [setLikes],
  );

  /** The shared count, already including a like the server has yet to confirm. */
  const likeCount = (photo) =>
    Math.max(0, (photo.likes ?? 0) + Number(likes.includes(photo.id)) - Number(counted(server[photo.id])));

  return { likes, toggleLike, likeCount };
}
