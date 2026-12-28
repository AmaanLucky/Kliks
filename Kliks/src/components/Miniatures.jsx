import { useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { usePhotos } from '../context/PhotosContext';
import PhotoCard from './PhotoCard';
import Reveal from './Reveal';

const Miniatures = () => {
  const { photos } = usePhotos();
  const rowRef = useRef(null);
  const items = photos.filter((p) => p.category === 'miniatures');
  if (items.length < 3) return null;

  const scroll = (direction) => rowRef.current.scrollBy({ left: direction * rowRef.current.clientWidth * 0.7, behavior: 'smooth' });
  const arrow = 'grid h-12 w-12 place-items-center rounded-full border border-white/40 transition-colors hover:border-accent hover:bg-accent hover:text-navy';

  return (
    <section aria-labelledby="miniatures-title" className="on-photo overflow-hidden bg-[#08090B] py-20 text-white lg:py-28">
      <Reveal className="shell flex flex-wrap items-end justify-between gap-6">
        <div>
          <h2 id="miniatures-title" className="section-title">
            A miniature world
          </h2>
          <p className="mt-4 max-w-md text-lg text-white/80">Palm-sized cars and figures, lit and framed like the real thing.</p>
        </div>
        <div className="hidden gap-2 sm:flex">
          <button type="button" className={arrow} onClick={() => scroll(-1)} aria-label="Scroll back">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button type="button" className={arrow} onClick={() => scroll(1)} aria-label="Scroll forward">
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      </Reveal>

      <div ref={rowRef} className="strip no-scrollbar mt-10 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1 pt-1">
        {items.map((photo) => (
          <PhotoCard
            key={photo.id}
            photo={photo}
            list={items.map((p) => p.id)}
            sizes={`(min-width: 640px) ${Math.round(photo.ratio * 560)}px, 80vw`}
            style={{ aspectRatio: photo.ratio }}
            className="h-[min(62vh,26rem)] shrink-0 snap-start sm:h-[min(70vh,35rem)]"
          />
        ))}
      </div>
    </section>
  );
};

export default Miniatures;
