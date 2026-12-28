import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Link2, Mail, Share2 } from 'lucide-react';
import { usePhotos } from '../context/PhotosContext';
import { categoryLabel } from '../lib/photo';

const cameraLine = (camera) => {
  if (!camera) return '';
  const { make, model, focalLength, aperture, shutter, iso } = camera;
  const body = model && make && model.toLowerCase().startsWith(make.toLowerCase()) ? model : [make, model].filter(Boolean).join(' ');
  return [body, focalLength, aperture, shutter, iso && `ISO ${iso}`.replace('ISO ISO', 'ISO')].filter(Boolean).join(', ');
};

const PhotoInfo = ({ photo, as: Heading = 'h2' }) => {
  const { likes, toggleLike } = usePhotos();
  const [message, setMessage] = useState('');
  const liked = likes.includes(photo.id);
  const url = `${window.location.origin}/photo/${photo.id}`;
  const camera = cameraLine(photo.camera);

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: `${photo.title} | Kliks`, url });
      } else {
        await navigator.clipboard.writeText(url);
        setMessage('Link copied');
      }
    } catch (err) {
      if (err.name !== 'AbortError') setMessage(`Copy this link: ${url}`);
    }
  };

  const action = 'btn min-w-[44px] px-3 hover:bg-muted/25 sm:px-4';

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
      <div className="min-w-0">
        <Heading className="font-display text-2xl font-medium leading-tight sm:text-3xl">{photo.title}</Heading>
        <p className="mt-1 text-sm opacity-80">{[photo.location, categoryLabel(photo.category)].filter(Boolean).join(' · ')}</p>
        {camera && <p className="mt-1 text-sm opacity-80">{camera}</p>}
      </div>
      <div className="-ml-3 flex flex-wrap items-center sm:ml-0">
        <button type="button" className={action} aria-pressed={liked} onClick={() => toggleLike(photo.id)}>
          <Heart className={`h-5 w-5 ${liked ? 'fill-accent text-accent' : ''}`} /> Like
        </button>
        <button type="button" className={action} onClick={share}>
          {navigator.share ? <Share2 className="h-5 w-5" /> : <Link2 className="h-5 w-5" />} Share
        </button>
        <Link to="/#contact" state={{ enquiry: photo.title }} className={action}>
          <Mail className="h-5 w-5" /> Ask for a print
        </Link>
      </div>
      <p role="status" className="w-full break-all text-sm empty:hidden">
        {message}
      </p>
    </div>
  );
};

export default PhotoInfo;
