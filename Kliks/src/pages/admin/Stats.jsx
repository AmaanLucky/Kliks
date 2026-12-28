import { useCallback, useEffect, useState } from 'react';
import { Eye, Heart, Loader2 } from 'lucide-react';
import { getStats } from '../../api/images';
import { imageUrl } from '../../lib/photo';
import { call } from './call';
import DailyChart, { DailyTable } from './DailyChart';
import Message from './Message';

const METRICS = [
  { id: 'visits', label: 'Visits', unit: ['visit', 'visits'] },
  { id: 'views', label: 'Photo views', unit: ['photo view', 'photo views'] },
];
const TOP = 5;
const sum = (list, key) => list.reduce((total, item) => total + item[key], 0);
const number = (n) => n.toLocaleString('en-IN');

function Tile({ label, period, value }) {
  return (
    <div className="flex flex-col rounded-xl bg-surface p-4 sm:p-5">
      <dt className="text-sm text-muted">
        <span className="block font-medium text-ink">{label}</span> {period}
      </dt>
      <dd className="mt-auto pt-3 text-3xl font-semibold sm:text-4xl">{number(value)}</dd>
    </div>
  );
}

function TopPhotos({ stats, photos }) {
  const [all, setAll] = useState(false);
  const byId = new Map(photos.map((p) => [p.id, p]));
  const ranked = stats
    .filter((s) => byId.has(s.id) && (s.views || s.likes))
    .sort((a, b) => b.views - a.views || b.likes - a.likes);

  return (
    <div>
      <h3 className="font-display text-xl font-medium">Most viewed photos</h3>
      {ranked.length === 0 && <p className="mt-3 text-sm text-muted">No photo has been opened or liked yet.</p>}
      <ol className="mt-2">
        {ranked.slice(0, all ? undefined : TOP).map((s) => {
          const photo = byId.get(s.id);
          return (
            <li key={s.id} className="flex items-center gap-4 border-b border-line py-2.5">
              <img src={imageUrl(photo.src, 'w-120,h-120,q-70')} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-md bg-surface object-cover" />
              <span className="min-w-0 flex-1 break-words text-sm font-medium">{photo.title}</span>
              <span className="flex w-14 shrink-0 items-center justify-end gap-1.5 text-sm tabular-nums">
                <Eye className="h-4 w-4 text-muted" aria-hidden="true" /> {number(s.views)}
                <span className="sr-only">views,</span>
              </span>
              <span className="flex w-12 shrink-0 items-center justify-end gap-1.5 text-sm tabular-nums">
                <Heart className="h-4 w-4 text-muted" aria-hidden="true" /> {number(s.likes)}
                <span className="sr-only">likes</span>
              </span>
            </li>
          );
        })}
      </ol>
      {ranked.length > TOP && (
        <button type="button" className="btn-outline mt-4 px-5" aria-expanded={all} onClick={() => setAll((v) => !v)}>
          {all ? 'Show fewer' : `Show all ${ranked.length}`}
        </button>
      )}
    </div>
  );
}

/** What visitors look at. photos: the library, or undefined while it loads. */
export default function Stats({ token, photos, onSessionEnd }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [metric, setMetric] = useState(METRICS[0]);

  const load = useCallback(async () => {
    setError('');
    const data = await call(getStats(token));
    if (data.status === 401) onSessionEnd(data.error);
    else if (data.error) setError(data.error);
    else setStats(data);
  }, [token, onSessionEnd]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section aria-labelledby="stats-heading" className="mb-14">
      <h2 id="stats-heading" className="font-display text-2xl font-medium">Visitors</h2>
      <p className="mb-5 mt-1 max-w-xl text-sm text-muted">
        Only daily totals are kept, nothing about who visited. Your own visits don’t count while you are logged in on this device.
      </p>

      {!stats && !error && (
        <p role="status" className="flex items-center gap-3 py-8 text-muted">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" /> Loading visitor numbers…
        </p>
      )}
      {error && (
        <div className="space-y-4 py-4">
          <Message>{`Visitor numbers did not load. ${error}`}</Message>
          <button type="button" className="btn-outline" onClick={load}>Try again</button>
        </div>
      )}
      {stats && (
        <>
          <dl className="grid grid-cols-3 gap-2 sm:gap-4">
            <Tile label="Visits" period="Last 30 days" value={sum(stats.days, 'visits')} />
            <Tile label="Photo views" period="Last 30 days" value={sum(stats.days, 'views')} />
            <Tile label="Likes" period="All time" value={sum(stats.photos, 'likes')} />
          </dl>
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-14">
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-xl font-medium">{metric.label} per day</h3>
                <div role="group" aria-label="Show" className="flex gap-2">
                  {METRICS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      aria-pressed={metric.id === m.id}
                      onClick={() => setMetric(m)}
                      className={`min-h-[44px] rounded-full border px-4 text-sm font-medium transition-colors ${
                        metric.id === m.id ? 'border-primary bg-primary text-on-primary' : 'border-line hover:border-ink'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <DailyChart days={stats.days} metric={metric.id} unit={metric.unit} />
              <DailyTable days={stats.days} />
            </div>
            {photos && <TopPhotos stats={stats.photos} photos={photos} />}
          </div>
        </>
      )}
    </section>
  );
}
