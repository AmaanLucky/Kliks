import { useEffect, useState } from 'react';
import { readColours } from '../lib/colour';

const known = new Map(); // photo id -> its colours; they never change

/** The main colours of every photo, by id. Empty until they have been worked out. */
export function useColours(photos) {
  const [colours, setColours] = useState(() => new Map(known));

  useEffect(() => {
    let active = true;
    const missing = photos.filter((p) => !known.has(p.id));
    if (!missing.length) return undefined;
    Promise.all(
      missing.map((p) =>
        readColours(p).then(
          (found) => known.set(p.id, found),
          () => {}, // unreadable preview: the photo just isn't listed under a colour
        ),
      ),
    ).then(() => active && setColours(new Map(known)));
    return () => {
      active = false;
    };
  }, [photos]);

  return colours;
}
