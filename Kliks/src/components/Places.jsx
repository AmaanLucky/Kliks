import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { usePhotos } from '../context/PhotosContext';
import { imageUrl } from '../lib/photo';
import Reveal from './Reveal';

const Places = () => {
  const { photos } = usePhotos();
  const location = useLocation();
  const located = useMemo(() => photos.filter((p) => p.location), [photos]);
  const [activeId, setActiveId] = useState(null);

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
  const active = located.find((p) => p.id === activeId) ?? located.find((p) => p.featured) ?? located[0];

  return (
    <section id="places" className="py-20 lg:py-28">
      <div className="shell grid gap-12 lg:grid-cols-[1fr_minmax(0,24rem)] lg:gap-20">
        <div>
          <Reveal>
            <h2 className="section-title">Where they were taken</h2>
            <p className="mt-4 max-w-lg text-lg text-muted">Pick a place to see the photo from there.</p>
          </Reveal>
          <dl className="mt-10 border-b border-line">
            {regions.map(([region, items]) => (
              <div key={region} className="grid gap-x-8 gap-y-1 border-t border-line py-5 sm:grid-cols-[11rem_1fr]">
                <dt className="py-1.5 font-display text-2xl leading-snug">{region}</dt>
                <dd className="flex flex-wrap gap-x-6">
                  {items.map(([place, [photo, ...others]]) => (
                    <Link
                      key={photo.id}
                      to={`/photo/${photo.id}`}
                      state={{ background: location, list: [photo, ...others].map((p) => p.id) }}
                      aria-label={others.length ? `${place}: ${others.length + 1} photos` : `${place}: ${photo.title}`}
                      onMouseEnter={() => setActiveId(photo.id)}
                      onFocus={() => setActiveId(photo.id)}
                      className={`inline-flex min-h-[44px] items-center underline decoration-line underline-offset-4 transition-colors hover:text-ink hover:decoration-accent hover:decoration-2 ${
                        active.id === photo.id ? 'text-ink lg:decoration-accent lg:decoration-2' : 'text-muted'
                      }`}
                    >
                      {place}
                      {others.length > 0 && <span className="ml-1.5 text-sm tabular-nums">({others.length + 1})</span>}
                    </Link>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <figure aria-hidden="true" className="sticky top-24 hidden self-start lg:block">
          <img
            key={active.id}
            src={imageUrl(active.src, 'w-800,q-75')}
            alt=""
            loading="lazy"
            className="aspect-[4/5] w-full rounded-md bg-surface object-cover animate-photo"
          />
          <figcaption className="mt-3">
            <span className="block font-display text-xl">{active.title}</span>
            <span className="text-sm text-muted">{active.location}</span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
};

export default Places;
