import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import snapshot from '../data/photos.json';
import savedProfile from '../data/profile.json';
import { getAllImages, getProfile } from '../api/images';
import { enrich } from '../lib/photo';
import { useLocalStorage } from '../hooks/useLocalStorage';

const PhotosContext = createContext(null);
const blurById = new Map(snapshot.map((p) => [p.id, p.blur]));

export function PhotosProvider({ children }) {
  // Start from the saved list, then swap in the live one once the server answers.
  const [photos, setPhotos] = useState(() => snapshot.map(enrich));
  const [isLive, setIsLive] = useState(false);
  const [likes, setLikes] = useLocalStorage('likedPhotos', []);
  const [portrait, setPortrait] = useState(savedProfile.src);
  const [filter, setFilter] = useState('all');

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
    const visible =
      filter === 'all'
        ? photos
        : photos.filter((p) => (filter === 'liked' ? likes.includes(p.id) : p.category === filter));
    return {
      photos,
      visible,
      isLive,
      likes,
      filter,
      setFilter,
      portrait,
      setPortrait,
      toggleLike: (id) => setLikes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
    };
  }, [photos, isLive, likes, filter, portrait, setLikes]);

  return <PhotosContext.Provider value={value}>{children}</PhotosContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const usePhotos = () => useContext(PhotosContext);
