// Anonymous counts for the admin's stats. The server keeps totals per day and nothing about the visitor.
import { useEffect } from 'react';
import { countView, countVisit } from '../api/images';

/** Runs `send` once per browser session, and never for the owner or while developing. */
const once = (key, send) => {
  if (import.meta.env.DEV) return;
  try {
    if (localStorage.getItem('kliks_admin_token') || sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
  } catch {
    return; // storage is blocked, so repeats could not be told apart
  }
  send().catch(() => {});
};

export const trackVisit = () => once('counted:visit', countVisit);

/** Counts a photo once it has been on screen for a second, so ones skipped past don't count. */
export function useViewCount(id) {
  useEffect(() => {
    if (!id) return undefined;
    const timer = setTimeout(() => {
      if (document.visibilityState === 'visible') once(`counted:${id}`, () => countView(id));
    }, 1000);
    return () => clearTimeout(timer);
  }, [id]);
}
