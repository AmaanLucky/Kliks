import { useState } from 'react';

const dayLabel = (day, options = { day: 'numeric', month: 'short' }) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { ...options, timeZone: 'UTC' });
const compact = new Intl.NumberFormat('en', { notation: 'compact' });

/** Smallest round axis top that fits, always with a whole number halfway up. */
const axisTop = (max) => {
  for (let scale = 1; ; scale *= 10) {
    const top = [2, 4, 6, 10].find((n) => n * scale >= max);
    if (top) return top * scale;
  }
};

/** Bars per day. days: [{ day, [metric]: number }]; unit: [singular, plural]. */
export default function DailyChart({ days, metric, unit }) {
  const [active, setActive] = useState(null);
  const count = (n) => `${n.toLocaleString('en-IN')} ${unit[n === 1 ? 0 : 1]}`;
  const top = axisTop(Math.max(...days.map((d) => d[metric])));
  const busiest = days.reduce((best, d) => (d[metric] > best[metric] ? d : best));
  const point = days[active];

  const select = (e) => {
    const { left, width } = e.currentTarget.getBoundingClientRect();
    const index = Math.floor(((e.clientX - left) / width) * days.length);
    setActive(Math.min(days.length - 1, Math.max(0, index)));
  };

  const onKeyDown = (e) => {
    const last = days.length - 1;
    const next = {
      ArrowLeft: Math.max(0, (active ?? last) - 1),
      ArrowRight: Math.min(last, (active ?? -1) + 1),
      Home: 0,
      End: last,
      Escape: null,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setActive(next);
  };

  return (
    <div>
      <p className="mb-6 text-sm text-muted">
        {busiest[metric] ? `Busiest day: ${dayLabel(busiest.day)}, ${count(busiest[metric])}` : `No ${unit[1]} in the last ${days.length} days`}
      </p>
      <div className="flex">
        <div aria-hidden="true" className="relative mr-2 h-44 w-8 shrink-0 text-right text-xs tabular-nums text-muted">
          {[1, 0.5, 0].map((at) => (
            <span key={at} className="absolute right-0 translate-y-1/2" style={{ bottom: `${at * 100}%` }}>
              {compact.format(top * at)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div
            role="group"
            tabIndex={0}
            aria-label={`${unit[1]} per day, last ${days.length} days. Use the left and right arrow keys to read each day.`}
            className="relative h-44"
            onPointerMove={select}
            onPointerDown={select}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
            onFocus={(e) => e.currentTarget.matches(':focus-visible') && setActive((i) => i ?? days.length - 1)}
            onBlur={() => setActive(null)}
            onKeyDown={onKeyDown}
          >
            {[1, 0.5, 0].map((at) => (
              <div key={at} aria-hidden="true" className="absolute inset-x-0 h-px bg-line" style={{ bottom: `${at * 100}%` }} />
            ))}
            <div aria-hidden="true" className="absolute inset-0 flex items-end gap-0.5">
              {days.map((d, i) => (
                <div key={d.day} className="flex h-full min-w-0 flex-1 items-end justify-center">
                  <div
                    className={`w-full max-w-6 rounded-t bg-primary transition-opacity ${active === null || active === i ? '' : 'opacity-40'}`}
                    style={{ height: `${(d[metric] / top) * 100}%`, minHeight: d[metric] ? 2 : 0 }}
                  />
                </div>
              ))}
            </div>
            <div
              role="status"
              className={`pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-lg border border-line bg-bg px-3 py-2 text-sm shadow-lg ${point ? '' : 'invisible'}`}
              style={{
                left: `${(((active ?? 0) + 0.5) / days.length) * 100}%`,
                transform: `translateX(-${((active ?? 0) / (days.length - 1)) * 100}%)`,
              }}
            >
              {point && (
                <>
                  <span className="block font-semibold">{count(point[metric])}</span>
                  <span className="text-muted">{dayLabel(point.day, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
                </>
              )}
            </div>
          </div>
          <div aria-hidden="true" className="mt-2 flex justify-between text-xs text-muted">
            {[0, Math.floor((days.length - 1) / 2), days.length - 1].map((i) => (
              <span key={i}>{i === days.length - 1 ? 'Today' : dayLabel(days[i].day)}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DailyTable({ days }) {
  return (
    <details className="mt-5">
      <summary className="inline-flex min-h-[44px] cursor-pointer items-center text-sm font-medium underline decoration-line underline-offset-4 hover:decoration-ink">
        See the numbers as a table
      </summary>
      <div className="mt-2 max-h-80 overflow-y-auto rounded-lg border border-line" tabIndex={0} role="region" aria-label="Daily numbers">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-surface text-left">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">Day</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Visits</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Photo views</th>
            </tr>
          </thead>
          <tbody>
            {[...days].reverse().map((d) => (
              <tr key={d.day} className="border-t border-line">
                <th scope="row" className="px-4 py-2 text-left font-normal">{dayLabel(d.day)}</th>
                <td className="px-4 py-2 text-right tabular-nums">{d.visits}</td>
                <td className="px-4 py-2 text-right tabular-nums">{d.views}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
