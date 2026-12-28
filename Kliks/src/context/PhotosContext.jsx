import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import snapshot from '../data/photos.json';
import savedProfile from '../data/profile.json';
import { getAllImages, getProfile } from '../api/images';
import { enrich } from '../lib/photo';
import { useColours } from '../hooks/useColours';
import { useSharedLikes } from '../hooks/useSharedLikes';

const PhotosContext = createContext(null);
const blurById = new Map(snapshot.map((p) => [p.id, p.blur]));

export function PhotosProvider({ children }) {
  // Start from the saved list, then swap in the live one once the server answers.
  const [photos, setPhotos] = useState(() => snapshot.map(enrich));
  const [isLive, setIsLive] = useState(false);
  const setCounts = useCallback((counts) => {
    setPhotos((all) => all.map((p) => ((counts[p.id] ?? p.likes) === p.likes ? p : { ...p, likes: counts[p.id] })));
  }, []);
  const { likes, toggleLike, likeCount } = useSharedLikes(photos, isLive, setCounts);
  const [portrait, setPortrait] = useState(savedProfile.src);
  const [filter, setFilter] = useState('all');
  const [colour, setColour] = useState(null);
  const colours = useColours(photos);

  useEffect(() => {
    getProfile()
      .then(({ src }) => src && setPortrait(src))
      .catch(() => {});
  }, []);

  // Runs on arrival and again after leaving the admin page, so edits made there show up.
  const onAdmin = useLocation().pathname.startsWith('/admin');
  useEffect(() => {
    if (onAdmin) return undefined;
    let active = true;
    setIsLive(false); // likes wait for the fresh list, so an older count can't replace a newer one
    getAllImages()
      .then((images) => {
        if (active) setPhotos(images.map((p) => enrich({ ...p, blur: blurById.get(p.id) })));
      })
      .catch(() => {})
      .finally(() => {
        if (active) setIsLive(true);
      });
    return () => {
      active = false;
    };
  }, [onAdmin]);

  const value = useMemo(() => {
    const inCategory =
      filter === 'all'
        ? photos
        : photos.filter((p) => (filter === 'liked' ? likes.includes(p.id) : p.category === filter));
    // The photos with most of the colour come first.
    const visible = colour
      ? inCategory
          .filter((p) => colours.get(p.id)?.[colour])
          .sort((a, b) => colours.get(b.id)[colour] - colours.get(a.id)[colour])
      : inCategory;
    return {
      photos,
      visible,
      inCategory,
      colours,
      colour,
      setColour,
      isLive,
      likes,
      filter,
      setFilter,
      portrait,
      setPortrait,
      toggleLike,
      likeCount,
    };
  }, [photos, isLive, likes, filter, colour, colours, portrait, toggleLike, likeCount]);

  return <PhotosContext.Provider value={value}>{children}</PhotosContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const usePhotos = () => useContext(PhotosContext);
