import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Helmet } from 'react-helmet-async';
import { usePhotos } from '../context/PhotosContext';
import { shrinkInto } from '../lib/morph';
import { blurUrl, imageUrl, photoPath, srcSet } from '../lib/photo';
import { useViewCount } from '../lib/track';
import PhotoInfo from './PhotoInfo';

const WIDTHS = [900, 1600, 2400];
const round = 'grid h-12 w-12 place-items-center rounded-full bg-black/55 text-white transition-colors hover:bg-white hover:text-black';

const Lightbox = () => {
  const { id } = useParams();
  const { photos, visible } = usePhotos();
  const navigate = useNavigate();
  const { state } = useLocation();
  const dialogRef = useRef(null);
  const touch = useRef(null);
  const closing = useRef(false);

  // Step through the set the photo was opened from, else the filtered gallery, else everything.
  const opened = state?.list && photos.filter((p) => state.list.includes(p.id));
  const list = [opened, visible, photos].find((set) => set?.some((p) => p.id === id)) ?? [];
  const index = list.findIndex((p) => p.id === id);
  const photo = list[index];
  const previous = list[index - 1];
  const next = list[index + 1];

  useViewCount(photo?.id);

  // Set when the photo grew out of its thumbnail, so it needs no entrance of its own.
  const thumb = state?.thumb;

  const close = () => {
    if (closing.current) return; // a second step back would leave the page
    closing.current = true;
    shrinkInto(id, () => navigate(-1));
  };
  const go = (target) =>
    target && !closing.current && navigate(photoPath(target.id), { replace: true, state: { ...state, thumb: null } });

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (!dialog.open) dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
    };
  }, []);

  useEffect(() => {
    [previous, next].filter(Boolean).forEach((p) => {
      const img = new Image();
      img.sizes = '100vw';
      img.srcset = srcSet(p.src, WIDTHS, 80);
    });
  }, [previous, next]);

  if (!photo) return null;

  const onKeyDown = (e) => {
    if (e.key === 'ArrowLeft') go(previous);
    if (e.key === 'ArrowRight') go(next);
  };

  const onTouchEnd = (e) => {
    const start = touch.current;
    touch.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? next : previous);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={photo.title}
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      className={`on-photo m-0 h-[100dvh] max-h-none w-screen max-w-none bg-black text-white ${thumb ? '' : 'animate-lightbox'}`}
    >
      <Helmet>
        <title>{`${photo.title} | Kliks`}</title>
      </Helmet>
      <div className="flex h-full flex-col">
        <div
          className="relative min-h-0 flex-1 touch-pan-y"
          onTouchStart={(e) => {
            touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
          }}
          onTouchEnd={onTouchEnd}
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          <img
            key={photo.id}
            src={imageUrl(photo.src, 'w-1600,q-80')}
            srcSet={srcSet(photo.src, WIDTHS, 80)}
            sizes={`min(100vw, ${Math.round(photo.ratio * 85)}vh)`}
            alt={photo.title}
            style={{
              aspectRatio: photo.ratio,
              width: `min(100%, calc((100dvh - 9rem) * ${photo.ratio}))`,
              backgroundImage: [thumb, blurUrl(photo)].filter(Boolean).map((url) => `url("${url}")`).join(', '),
              viewTransitionName: 'photo',
            }}
            className={`absolute inset-0 m-auto max-h-full bg-cover object-contain ${thumb ? '' : 'animate-photo'}`}
          />

          <p className="absolute left-4 top-4 rounded-full bg-black/55 px-3 py-1.5 text-sm tabular-nums" aria-live="polite">
            {index + 1} of {list.length}
          </p>
          <button type="button" onClick={close} aria-label="Close" className={`${round} absolute right-3 top-3`}>
            <X className="h-6 w-6" />
          </button>
          {previous && (
            <button type="button" onClick={() => go(previous)} aria-label="Previous photo" className={`${round} absolute left-3 top-1/2 hidden -translate-y-1/2 sm:grid`}>
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}
          {next && (
            <button type="button" onClick={() => go(next)} aria-label="Next photo" className={`${round} absolute right-3 top-1/2 hidden -translate-y-1/2 sm:grid`}>
              <ChevronRight className="h-6 w-6" />
            </button>
          )}
        </div>

        <div className="shell shrink-0 py-4">
          <PhotoInfo key={photo.id} photo={photo} />
          <div className="mt-2 flex justify-between sm:hidden">
            <button type="button" className="btn -ml-3 px-3" disabled={!previous} onClick={() => go(previous)}>
              <ChevronLeft className="h-5 w-5" /> Previous
            </button>
            <button type="button" className="btn -mr-3 px-3" disabled={!next} onClick={() => go(next)}>
              Next <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
};

export default Lightbox;
