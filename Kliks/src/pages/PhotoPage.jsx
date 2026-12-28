import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft } from 'lucide-react';
import { usePhotos } from '../context/PhotosContext';
import { blurUrl, imageUrl, photoPath, srcSet } from '../lib/photo';
import { useViewCount } from '../lib/track';
import PhotoCard from '../components/PhotoCard';
import PhotoInfo from '../components/PhotoInfo';
import NotFoundPage from './NotFoundPage';

/** Full page for people who arrive from a shared link or a search engine. */
const PhotoPage = () => {
  const { id } = useParams();
  const { photos, isLive } = usePhotos();
  const photo = photos.find((p) => p.id === id);
  useViewCount(photo?.id);

  if (!photo) {
    return isLive ? (
      <NotFoundPage />
    ) : (
      <p role="status" className="shell grid min-h-[80vh] place-items-center pt-16 text-muted">
        Loading photo…
      </p>
    );
  }

  const more = photos.filter((p) => p.id !== id && p.category === photo.category).slice(0, 4);

  return (
    <div className="shell pb-20 pt-24">
      <Helmet>
        <title>{`${photo.title} | Kliks`}</title>
        <meta name="description" content={`${photo.title}${photo.location ? `, ${photo.location}` : ''}. Photographed by Amaan Ahmed.`} />
        <meta property="og:title" content={`${photo.title} | Kliks`} />
        <link rel="canonical" href={`${import.meta.env.VITE_SITE_URL}${photoPath(photo.id)}`} />
        <meta property="og:url" content={`${import.meta.env.VITE_SITE_URL}${photoPath(photo.id)}`} />
        <meta property="og:image" content={imageUrl(photo.src, 'w-1200,h-630')} />
      </Helmet>
      <Link to="/#gallery" className="btn -ml-4 px-4 hover:bg-surface">
        <ArrowLeft className="h-4 w-4" /> All photos
      </Link>
      <img
        src={imageUrl(photo.src, 'w-1600,q-80')}
        srcSet={srcSet(photo.src, [600, 900, 1600, 2400], 80)}
        sizes={`min(100vw, ${Math.round(photo.ratio * 68)}vh)`}
        alt={photo.title}
        fetchPriority="high"
        style={{
          aspectRatio: photo.ratio,
          width: `min(100%, calc(68vh * ${photo.ratio}))`,
          backgroundImage: `url("${blurUrl(photo)}")`,
        }}
        className="mx-auto mb-6 mt-4 rounded-md bg-cover"
      />
      <PhotoInfo key={photo.id} photo={photo} as="h1" />

      {more.length > 0 && (
        <section className="mt-16">
          <h2 className="font-display text-3xl">More like this</h2>
          <div className="mt-6 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
            {more.map((p) => (
              <PhotoCard key={p.id} photo={p} sizes="(min-width: 1024px) 24vw, 48vw" className="aspect-[4/5]" />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default PhotoPage;
