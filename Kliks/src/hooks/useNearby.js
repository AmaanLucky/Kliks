import { useEffect, useState } from 'react';

/** True once the element has come close to the screen, for loading heavy things late. */
export function useNearby(ref, margin = '600px') {
  const [near, setNear] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: margin });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [ref, margin]);
  return near;
}
