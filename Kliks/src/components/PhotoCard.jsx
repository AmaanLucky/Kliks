import { useState } from 'react';
import { Heart } from 'lucide-react';
import { usePhotos } from '../context/PhotosContext';
import { blurUrl, imageUrl, srcSet } from '../lib/photo';
import PhotoLink from './PhotoLink';

const PhotoCard = ({ photo, sizes, style, className = '', onRatio, list }) => {
  const { likes, toggleLike, likeCount } = usePhotos();
  const [loaded, setLoaded] = useState(false);
  const liked = likes.includes(photo.id);
  const count = likeCount(photo);

  const handleLoad = (e) => {
    setLoaded(true);
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalHeight) onRatio?.(photo.id, naturalWidth / naturalHeight);
  };

  return (
    <div
      style={style}
      className={`on-photo group relative overflow-hidden rounded-md bg-surface bg-cover bg-center ${className}`}
    >
      <div
        aria-hidden="true"
        className="absolute inset-0 scale-110 bg-cover bg-center blur-md"
        style={{ backgroundImage: `url("${blurUrl(photo)}")` }}
      />
      <PhotoLink
        photo={photo}
        list={list}
        className="absolute inset-0 text-white focus-visible:!outline-offset-[-4px]"
      >
        <img
          data-photo={photo.id}
          src={imageUrl(photo.src, 'w-600,q-75')}
          srcSet={srcSet(photo.src, [300, 450, 600, 900, 1200])}
          sizes={sizes}
          alt={photo.title}
          loading="lazy"
          decoding="async"
          onLoad={handleLoad}
          className={`h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.04] ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 pr-20 pt-14 opacity-0 transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100"
        >
          <span className="block font-display text-xl leading-tight">{photo.title}</span>
          {photo.location && <span className="mt-1 block text-sm text-white/85">{photo.location}</span>}
        </span>
      </PhotoLink>
      <button
        type="button"
        onClick={() => toggleLike(photo.id)}
        aria-pressed={liked}
        aria-label={`Like ${photo.title}${count ? `, ${count} so far` : ''}`}
        className={`absolute bottom-1.5 right-1.5 flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold tabular-nums text-white transition-opacity focus-visible:opacity-100 group-hover:opacity-100 ${
          liked ? '' : 'opacity-0'
        }`}
      >
        <Heart className={`h-5 w-5 drop-shadow transition-transform active:scale-75 ${liked ? 'fill-accent text-accent' : ''}`} />
        {count > 0 && <span className="[text-shadow:0_1px_3px_rgb(0_0_0/0.8)]">{count}</span>}
      </button>
    </div>
  );
};

export default PhotoCard;
