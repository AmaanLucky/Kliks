import { Play } from 'lucide-react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { usePhotos } from '../context/PhotosContext';
import { COLOURS } from '../lib/colour';
import { CATEGORIES } from '../lib/photo';
import { packGrid } from '../lib/packGrid';
import PhotoCard from './PhotoCard';
import Reveal from './Reveal';
import Slideshow from './Slideshow';

const ROW = 4; // px; cards span as many of these small rows as their height needs
const STEP = 24;

const layoutFor = (width) => {
  if (width >= 1024) return { columns: 4, gap: 12 };
  if (width >= 640) return { columns: 3, gap: 10 };
  return { columns: 2, gap: 8 };
};

const Gallery = () => {
  const { photos, visible, likes, filter, setFilter, inCategory, colours, colour, setColour } = usePhotos();
  const [count, setCount] = useState(STEP);
  const [width, setWidth] = useState(0);
  const [ratios, setRatios] = useState({});
  const [playing, setPlaying] = useState(false);
  const gridRef = useRef(null);
  const stop = useCallback(() => setPlaying(false), []);

  // Full screen has to come first, or the browser would draw the page over the slideshow.
  const play = async () => {
    await document.documentElement.requestFullscreen?.().catch(() => {});
    setPlaying(true);
  };

  // Measured before first paint so links to later sections scroll to the right place.
  useLayoutEffect(() => {
    setWidth(gridRef.current.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(gridRef.current);
    return () => observer.disconnect();
  }, []);

  // Corrects the reserved space if a photo's stored shape turns out to be wrong.
  const handleRatio = useCallback((id, ratio) => {
    setRatios((prev) => (prev[id] === ratio ? prev : { ...prev, [id]: ratio }));
  }, []);

  const chips = [
    { id: 'all', label: 'All', total: photos.length },
    ...CATEGORIES.map((c) => ({ ...c, total: photos.filter((p) => p.category === c.id).length })),
    { id: 'liked', label: 'Liked', total: photos.filter((p) => likes.includes(p.id)).length },
  ].filter((c) => c.total > 0 || c.id === filter);

  const swatches = COLOURS.map((c) => ({
    ...c,
    total: inCategory.filter((p) => colours.get(p.id)?.[c.id]).length,
  })).filter((c) => c.total > 0 || c.id === colour);

  const { columns, gap } = layoutFor(width);
  const columnWidth = (width - gap * (columns - 1)) / columns;
  const shown = visible.slice(0, count);

  const cards = shown.map((photo) => {
    const known = photo.ratio;
    const measured = ratios[photo.id];
    const ratio = measured && Math.abs(measured - known) / known > 0.03 ? measured : known;
    const span = ratio > 1.25 || (photo.featured && ratio >= 0.95) ? 2 : 1;
    const cardWidth = columnWidth * span + gap * (span - 1);
    return { photo, span, cardWidth, rows: Math.max(1, Math.round((cardWidth / ratio + gap) / ROW)) };
  });
  const positions = packGrid(cards, columns);

  return (
    <section id="gallery" className="py-20 lg:py-28">
      <div className="shell">
        <Reveal>
          <h2 className="section-title">The gallery</h2>
        </Reveal>

        <div className="no-scrollbar -mx-5 mt-8 flex gap-2 overflow-x-auto px-5 py-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter photos">
          {chips.map((c) => (
            <button
              key={c.id}
              type="button"
              aria-pressed={filter === c.id}
              onClick={() => {
                setFilter(c.id);
                setCount(STEP);
              }}
              className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${
                filter === c.id ? 'border-primary bg-primary text-on-primary' : 'border-line hover:border-ink'
              }`}
            >
              {c.label} <span className="ml-1 tabular-nums opacity-75">{c.total}</span>
            </button>
          ))}
        </div>

        <div className="mb-8 mt-3 flex min-h-[44px] items-center justify-between gap-3">
          <div className="no-scrollbar -ml-2 flex min-w-0 items-center overflow-x-auto" role="group" aria-label="Filter by colour">
            {swatches.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={colour === c.id}
                aria-label={`${c.label}, ${c.total} ${c.total === 1 ? 'photo' : 'photos'}`}
                title={c.label}
                onClick={() => {
                  setColour(colour === c.id ? null : c.id);
                  setCount(STEP);
                }}
                className="group grid h-11 w-11 shrink-0 place-items-center rounded-full"
              >
                <span
                  className={`h-6 w-6 rounded-full border border-muted/60 ring-offset-2 ring-offset-bg transition group-hover:scale-110 ${
                    colour === c.id ? 'ring-2 ring-ink' : ''
                  }`}
                  style={{ backgroundColor: c.swatch }}
                />
              </button>
            ))}
            {colour && (
              <button type="button" className="btn hidden shrink-0 px-3 hover:bg-surface sm:inline-flex" onClick={() => setColour(null)}>
                Any colour
              </button>
            )}
          </div>
          {visible.length > 1 && (
            <button type="button" className="btn-outline min-w-[44px] shrink-0 px-3 sm:px-5" onClick={play}>
              <Play className="h-4 w-4" aria-hidden="true" /> <span className="sr-only sm:not-sr-only">Slideshow</span>
            </button>
          )}
        </div>

        <div
          ref={gridRef}
          className="grid"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gridAutoRows: ROW, columnGap: gap }}
        >
          {width > 0 &&
            cards.map(({ photo, cardWidth }, i) => {
              const { column, row, span, rows } = positions[i];
              return (
                <PhotoCard
                  key={photo.id}
                  photo={photo}
                  onRatio={handleRatio}
                  sizes={`${Math.round(cardWidth)}px`}
                  style={{
                    gridColumn: `${column + 1} / span ${span}`,
                    gridRow: `${row + 1} / span ${rows}`,
                    marginBottom: gap,
                  }}
                />
              );
            })}
        </div>

        {visible.length === 0 && (
          <p className="py-16 text-center text-muted">{colour ? 'No photos here in that colour.' : 'Nothing here yet. Tap the heart on a photo to keep it in this list.'}</p>
        )}

        <div className="mt-10 flex flex-col items-center gap-4">
          <p role="status" className="text-sm text-muted">
            Showing {shown.length} of {visible.length} photos
          </p>
          {count < visible.length && (
            <button type="button" className="btn-primary" onClick={() => setCount((n) => n + STEP)}>
              Show more photos
            </button>
          )}
        </div>
      </div>
      {playing && <Slideshow photos={visible} onClose={stop} />}
    </section>
  );
};

export default Gallery;
