import { photoMeta } from '../data/photoMeta.js';

export const CATEGORIES = [
  { id: 'skies', label: 'Skies' },
  { id: 'miniatures', label: 'Miniatures' },
  { id: 'railways', label: 'Railways' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'nature', label: 'Nature' },
  { id: 'streets', label: 'Streets & moments' },
];

export const categoryLabel = (id) => CATEGORIES.find((c) => c.id === id)?.label ?? '';

const fileKey = (src) => src.split('/').pop().split('?')[0];

/** Resized image URL through ImageKit, e.g. imageUrl(src, 'w-600,q-75'). */
export const imageUrl = (src, transform) =>
  `${src}${src.includes('?') ? '&' : '?'}tr=${transform}`;

export const srcSet = (src, widths, quality = 75) =>
  widths.map((w) => `${imageUrl(src, `w-${w},q-${quality}`)} ${w}w`).join(', ');

/** Upright 4:5 crop around the face; z-0.7 zooms out to leave room for hair and shoulders. */
export const portraitUrl = (src, width) => imageUrl(src, `w-${width},h-${width * 1.25},fo-face,z-0.7,q-75`);

export const blurUrl = (photo) => photo.blur || imageUrl(photo.src, 'w-20,q-30,bl-4');

/** Fills gaps in older records (category, location, shape) from photoMeta. The API returns null for fields never saved. */
export const enrich = (photo) => {
  const meta = photoMeta[fileKey(photo.src)] ?? {};
  return {
    ...photo,
    title: photo.title.trim(),
    category: photo.category ?? meta.category ?? '',
    location: photo.location ?? meta.location ?? '',
    featured: photo.featured ?? meta.featured ?? false,
    ratio: photo.width && photo.height ? photo.width / photo.height : meta.ratio || photo.ratio || 0.75,
  };
};
