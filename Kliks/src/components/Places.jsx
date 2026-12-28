import { Suspense, lazy, useMemo, useRef, useState } from 'react';
import { usePhotos } from '../context/PhotosContext';
import { useNearby } from '../hooks/useNearby';
import { useOpenPhoto } from '../hooks/useOpenPhoto';
import PhotoLink from './PhotoLink';
import Reveal from './Reveal';

const PlacesMap = lazy(() => import('./PlacesMap'));

/** Holds the map's space and loads it, with its tiles, only when the visitor gets near. */
const MapSlot = ({ places, ...props }) => {
  const ref = useRef(null);
  const near = useNearby(ref);
  return (
    <div ref={ref} className="mt-10 h-[min(70vh,26rem)] rounded-md bg-navy-deep sm:h-[min(70vh,36rem)]">
      {near && places.length > 0 && (
        <Suspense fallback={null}>
          <PlacesMap places={places} {...props} />
        </Suspense>
      )}
    </div>
  );
};

const Places = () => {
  const { photos } = usePhotos();
  const openPhoto = useOpenPhoto();
  const located = useMemo(() => photos.filter((p) => p.location), [photos]);
  const [activeId, setActiveId] = useState(null);

  // One entry per named place that has a map position.
  const mapped = useMemo(() => {
    const map = new Map();
    located.filter((p) => p.position).forEach((photo) => {
      const place = map.get(photo.location);
      if (place) place.photos.push(photo);
      else map.set(photo.location, { name: photo.location, latLng: [photo.position.lat, photo.position.lng], photos: [photo] });
    });
    return [...map.values()];
  }, [located]);

  // 'Marine Lines, Mumbai' is listed as Marine Lines under Mumbai; repeat visits share one entry.
  const regions = useMemo(() => {
    const map = new Map();
    located.forEach((photo) => {
      const parts = photo.location.split(',').map((s) => s.trim());
      const region = parts.at(-1);
      const place = parts.slice(0, -1).join(', ') || region;
      if (!map.has(region)) map.set(region, new Map());
      const places = map.get(region);
      places.set(place, [...(places.get(place) ?? []), photo]);
    });
    return [...map].map(([region, places]) => [region, [...places]]).sort((a, b) => b[1].length - a[1].length);
  }, [located]);

  if (!located.length) return null;

  return (
    <section id="places" className="py-20 lg:py-28">
      <div className="shell">
        <Reveal>
          <h2 className="section-title">Where they were taken</h2>
          <p className="mt-4 max-w-lg text-lg text-muted">Tap a photo on the map, or pick a place from the list below it.</p>
        </Reveal>
        <MapSlot places={mapped} activeId={activeId} onOpen={(photos, element) => openPhoto(photos[0], photos.map((p) => p.id), element)} />
        <dl className="mt-8 border-b border-line">
          {regions.map(([region, items]) => (
            <div key={region} className="grid gap-x-8 gap-y-1 border-t border-line py-5 sm:grid-cols-[13rem_1fr]">
              <dt className="py-1.5 font-display text-2xl leading-snug">{region}</dt>
              <dd className="flex flex-wrap gap-x-6">
                {items.map(([place, [photo, ...others]]) => (
                  <PhotoLink
                    key={photo.id}
                    photo={photo}
                    list={[photo, ...others].map((p) => p.id)}
                    aria-label={others.length ? `${place}: ${others.length + 1} photos` : `${place}: ${photo.title}`}
                    onMouseEnter={() => setActiveId(photo.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onFocus={() => setActiveId(photo.id)}
                    onBlur={() => setActiveId(null)}
                    className="inline-flex min-h-[44px] items-center text-muted underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-accent hover:decoration-2"
                  >
                    {place}
                    {others.length > 0 && <span className="ml-1.5 text-sm tabular-nums">({others.length + 1})</span>}
                  </PhotoLink>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
};

export default Places;
