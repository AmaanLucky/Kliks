import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { usePhotos } from '../context/PhotosContext';
import { blurUrl, imageUrl, srcSet } from '../lib/photo';

const PhotoCard = ({ photo, sizes, style, className = '', onRatio, list }) => {
  const location = useLocation();
  const { likes, toggleLike } = usePhotos();
  const [loaded, setLoaded] = useState(false);
  const liked = likes.includes(photo.id);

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
      <Link
        to={`/photo/${photo.id}`}
        state={{ background: location, list }}
        className="absolute inset-0 text-white focus-visible:!outline-offset-[-4px]"
      >
        <img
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
          className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 pr-14 pt-14 opacity-0 transition-opacity duration-300 group-focus-within:opacity-100 group-hover:opacity-100"
        >
          <span className="block font-display text-xl leading-tight">{photo.title}</span>
          {photo.location && <span className="mt-1 block text-sm text-white/85">{photo.location}</span>}
        </span>
      </Link>
      <button
        type="button"
        onClick={() => toggleLike(photo.id)}
        aria-pressed={liked}
        aria-label={`Like ${photo.title}`}
        className={`absolute bottom-1.5 right-1.5 grid h-11 w-11 place-items-center rounded-full text-white transition-opacity focus-visible:opacity-100 group-hover:opacity-100 ${
          liked ? '' : 'opacity-0'
        }`}
      >
        <Heart className={`h-5 w-5 drop-shadow ${liked ? 'fill-accent text-accent' : ''}`} />
      </button>
    </div>
  );
};

export default PhotoCard;
