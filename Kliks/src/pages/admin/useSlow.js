import { useEffect, useState } from 'react';

/** True once `active` has lasted a few seconds: the free-tier server can take a minute to wake up. */
export function useSlow(active, delay = 5000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(() => setSlow(true), delay);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active, delay]);
  return slow;
}
