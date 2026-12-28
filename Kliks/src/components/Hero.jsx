import { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { usePhotos } from '../context/PhotosContext';
import { srcSet, imageUrl } from '../lib/photo';

// File name and the part of the frame to keep when the photo is cropped to the screen.
// landscapeOnly: on a phone the headline would cover the subject.
// The first one is also preloaded in index.html.
const SLIDES = [
  { file: '1793540258920_1000406565_2ALhv9W2aW.jpg', focus: '60% 68%' },
  { file: '1778148430703_IMG_20260428_130400_kR5yd0o_F.jpg', focus: '55% 100%', landscapeOnly: true },
  { file: 'IMG20241015174201.jpg', focus: '40% 80%' },
  { file: 'IMG20241011182501.jpg', focus: '60% 70%' },
];
const WIDTHS = [960, 1600, 2400];
const INTERVAL = 6500;

const Hero = () => {
  const { photos } = usePhotos();
  const slides = useMemo(() => {
    const portrait = window.matchMedia('(max-aspect-ratio: 1)').matches;
    const found = SLIDES.filter((s) => !(portrait && s.landscapeOnly)).map((s) => {
      const photo = photos.find((p) => p.src.includes(s.file));
      return photo && { ...photo, focus: s.focus };
    }).filter(Boolean);
    return found.length ? found : photos.slice(0, 1);
  }, [photos]);

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // Other slides load only after the first one is on screen.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!playing || !ready || slides.length < 2) return undefined;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % slides.length), INTERVAL);
    return () => clearTimeout(timer);
  }, [playing, ready, index, slides.length]);

  const current = slides[index % slides.length];

  return (
    <section aria-label="Introduction" className="on-photo relative h-[100svh] min-h-[34rem] overflow-hidden bg-navy-deep text-white">
      {slides.map((photo, i) =>
        i === 0 || ready ? (
          <img
            key={photo.id}
            src={imageUrl(photo.src, 'w-1600,q-75')}
            srcSet={srcSet(photo.src, WIDTHS)}
            sizes={`(max-aspect-ratio: ${photo.ratio}) ${Math.round(photo.ratio * 100)}vh, 100vw`}
            alt=""
            fetchPriority={i === 0 ? 'high' : 'low'}
            onLoad={i === 0 ? () => setReady(true) : undefined}
            onError={i === 0 ? () => setReady(true) : undefined}
            style={{ objectPosition: photo.focus }}
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1600ms] ease-in-out ${
              i === index ? 'opacity-100' : 'opacity-0'
            }`}
          />
        ) : null,
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/45" />

      <div className="shell relative flex h-full flex-col justify-end pb-8 sm:pb-12">
        <h1 className="max-w-[14ch] font-display text-[clamp(2.9rem,8.5vw,7.5rem)] font-medium leading-[0.98] tracking-tight">
          The little things that go unnoticed
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-white/85">
          Skies, trains, streets and miniature cars, photographed by Amaan Ahmed.
        </p>

        <div className="mt-8 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <a href="#gallery" className="btn bg-accent text-navy hover:bg-white">
            See the photos
          </a>

          {slides.length > 1 && (
            <div className="flex items-center gap-3">
              <p className="text-sm">
                <span className="font-medium">{current.title}</span>
                {current.location && <span className="text-white/75">, {current.location}</span>}
              </p>
              <div className="flex">
                {slides.map((photo, i) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Show ${photo.title}`}
                    aria-current={i === index}
                    className="grid h-11 w-7 place-items-center"
                  >
                    <span className={`h-2 rounded-full transition-all ${i === index ? 'w-5 bg-accent' : 'w-2 bg-white/60'}`} />
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setPlaying((v) => !v)}
                aria-label={playing ? 'Pause slideshow' : 'Play slideshow'}
                className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/15"
              >
                {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default Hero;
