import { useCallback, useEffect, useRef, useState } from 'react';
import { openLikeFeed, sendLike } from '../api/images';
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
const confirmed = (liked, { likes, version }) => [liked ? 'on' : 'off', likes, version].join('|');

/**
 * Likes are kept in this browser and sent to the server one at a time.
 *
 * `server` remembers, per photo, whether the count we hold includes this visitor: 'on' or 'off'.
 * A '?' is added while a change is being sent and only removed when the server confirms, so a lost
 * reply or a page closed too early is always sent again. Sending the same thing twice is harmless.
 * Once confirmed, the count and its version follow, as in 'on|12|1766900000000', for other open tabs.
 *
 * Counts changed by other people arrive live. Each has a version, so an older one never replaces a newer one.
 */
export function useSharedLikes(photos, ready, setCounts) {
  const [likes, setLikes] = useLocalStorage('likedPhotos', []);
  const [server, setServer] = useState(() => read(KEY, {}));
  const latest = useRef(server);
  const sending = useRef(false);
  const due = useRef(true); // on arrival and after a tap here; a tap in another tab is sent by that tab
  const failed = useRef(new Set());
  const [, retry] = useState(0);
  const versions = useRef({});
  const held = useRef({}); // counts that arrived while our own change to the same photo was being sent
  const ids = useRef([]);
  ids.current = photos.map((p) => p.id);

  /** changes: { photoId: { likes, version } } */
  const receive = useCallback(
    (changes) => {
      const fresh = {};
      Object.entries(changes).forEach(([id, change]) => {
        const last = versions.current[id] ?? 0;
        if (unsure(latest.current[id])) {
          // It may or may not include our own like; the reply to our request settles that.
          if (change.version >= (held.current[id]?.version ?? 0)) held.current[id] = change;
        } else if (change.version >= last) {
          versions.current[id] = change.version;
          fresh[id] = change.likes;
        }
      });
      if (Object.keys(fresh).length) setCounts(fresh);
    },
    [setCounts],
  );

  /** After a change of ours is confirmed: its count, then anything newer that was waiting. */
  const settle = useCallback(
    (id, change) => {
      const waiting = held.current[id];
      delete held.current[id];
      if (change) receive({ [id]: change });
      if (waiting) receive({ [id]: waiting });
    },
    [receive],
  );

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
        record(id, gone ? (liked ? 'on' : 'off') : confirmed(liked, result));
        settle(id, gone ? null : result);
      });
  });

  const sendAgain = useCallback(() => {
    due.current = true;
    failed.current.clear();
    retry((n) => n + 1);
  }, []);

  useEffect(() => {
    // Another tab sent or confirmed a like: whether our count includes it changes too.
    const onStorage = (e) => {
      if (e.key !== KEY || !e.newValue) return;
      const before = latest.current;
      latest.current = JSON.parse(e.newValue);
      setServer(latest.current);
      Object.entries(latest.current).forEach(([id, state]) => {
        if (state === before[id] || unsure(state)) return;
        const [, likes, version] = state.split('|');
        settle(id, version && { likes: Number(likes), version: Number(version) });
      });
    };
    window.addEventListener('online', sendAgain);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('online', sendAgain);
      window.removeEventListener('storage', onStorage);
    };
  }, [settle, sendAgain]);

  // Live counts, only while the page is being looked at. Every connection starts with all the counts.
  useEffect(() => {
    if (!ready) return undefined;
    let close;
    const onAll = ({ likes: counts, version }) => {
      receive(Object.fromEntries(ids.current.map((id) => [id, { likes: counts[id] ?? 0, version }])));
      if (failed.current.size) sendAgain(); // the server is back: send what is waiting
    };
    const onLike = ({ id, ...change }) => receive({ [id]: change });
    const update = () => {
      close?.();
      close = document.hidden ? null : openLikeFeed(onAll, onLike);
    };
    update();
    document.addEventListener('visibilitychange', update);
    return () => {
      document.removeEventListener('visibilitychange', update);
      close?.();
    };
  }, [ready, receive, sendAgain]);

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
