import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpToLine } from 'lucide-react';
import { reorderImages } from '../../api/images';
import { imageUrl } from '../../lib/photo';
import { call } from './call';
import Message from './Message';

const MOVES = [
  { action: 'top', label: 'to the top', Icon: ArrowUpToLine },
  { action: 'earlier', label: 'earlier', Icon: ArrowLeft },
  { action: 'later', label: 'later', Icon: ArrowRight },
];

export default function ArrangeGrid({ photos, token, onCancel, onSaved, onSessionEnd }) {
  const [order, setOrder] = useState(() => photos.map((p) => p.id));
  const [dragging, setDragging] = useState(null);
  const [target, setTarget] = useState(null); // { id, after }
  const [moved, setMoved] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const list = useRef(null);
  const refocus = useRef(null);
  const byId = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos]);
  const changed = order.some((id, i) => id !== photos[i].id);

  // Moving a tile in the DOM drops keyboard focus, so put it back on the button that was pressed.
  useLayoutEffect(() => {
    if (!refocus.current) return;
    const { id, action } = refocus.current;
    refocus.current = null;
    list.current
      .querySelector(`[data-move="${id}:${action}"]`)
      ?.focus({ preventScroll: action === 'top' });
  }, [order]);

  const place = (id, index) => {
    const next = order.filter((other) => other !== id);
    next.splice(index, 0, id);
    setOrder(next);
    setMoved(`${byId.get(id).title} is now number ${index + 1} of ${order.length}`);
  };

  const press = (id, index, action) => {
    const to = { top: 0, earlier: index - 1, later: index + 1 }[action];
    if (saving || to === index || to < 0 || to >= order.length) return;
    refocus.current = { id, action };
    place(id, to);
  };

  const drop = (e) => {
    e.preventDefault();
    if (dragging && target && dragging !== target.id) {
      const rest = order.filter((id) => id !== dragging);
      place(dragging, rest.indexOf(target.id) + (target.after ? 1 : 0));
    }
    setTarget(null);
  };

  const save = async () => {
    setSaving(true);
    setError('');
    const data = await call(reorderImages(order, token));
    if (data.status === 401) return onSessionEnd(data.error);
    if (data.error) {
      setSaving(false);
      return setError(data.error);
    }
    onSaved(order);
  };

  return (
    <>
      <div className="sticky top-16 z-10 mb-6 border-b border-line bg-bg py-3">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className="btn-primary" onClick={save} disabled={saving || !changed}>
            {saving ? 'Saving…' : 'Save order'}
          </button>
          <button type="button" className="btn-outline" onClick={onCancel} disabled={saving}>Cancel</button>
          <p role="status" className="min-w-0 break-words text-sm text-muted">{moved}</p>
        </div>
        {error && <div className="mt-3"><Message>{error}</Message></div>}
      </div>
      <p className="mb-6 text-sm text-muted">
        Drag a photo to a new place, or use the buttons under it. The first photo shows first on the site.
      </p>
      <ol
        ref={list}
        className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-5 xl:grid-cols-6"
        onDragOver={(e) => dragging && e.preventDefault()}
        onDrop={drop}
      >
        {order.map((id, index) => {
          const photo = byId.get(id);
          const isTarget = target?.id === id && dragging !== id;
          return (
            <li
              key={id}
              draggable={!saving}
              onDragStart={(e) => {
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', id);
                setDragging(id);
              }}
              onDragOver={(e) => {
                if (!dragging) return;
                const box = e.currentTarget.getBoundingClientRect();
                const after = e.clientX > box.left + box.width / 2;
                if (target?.id !== id || target.after !== after) setTarget({ id, after });
              }}
              onDragEnd={() => {
                setDragging(null);
                setTarget(null);
              }}
              className={`relative min-w-0 cursor-grab scroll-mt-20 active:cursor-grabbing ${dragging === id ? 'opacity-40' : ''}`}
            >
              {isTarget && (
                <span
                  aria-hidden="true"
                  className={`absolute inset-y-0 w-1 rounded-full bg-primary ${target.after ? '-right-2 sm:-right-3' : '-left-2 sm:-left-3'}`}
                />
              )}
              <img
                src={imageUrl(photo.src, 'w-400,q-70')}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className="aspect-square w-full rounded-lg bg-surface object-cover"
              />
              <p className="mt-2 truncate text-sm font-medium" title={photo.title}>
                {index + 1}. {photo.title}
              </p>
              <div className="-ml-3 flex">
                {MOVES.map(({ action, label, Icon }) => {
                  const atEnd = action === 'later' ? index === order.length - 1 : index === 0;
                  return (
                    <button
                      key={action}
                      type="button"
                      data-move={`${id}:${action}`}
                      // Not `disabled`: that would drop focus when a photo reaches either end.
                      aria-disabled={atEnd || saving}
                      aria-label={`Move ${photo.title} ${label}`}
                      title={`Move ${label}`}
                      onClick={() => press(id, index, action)}
                      className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-surface aria-disabled:cursor-not-allowed aria-disabled:opacity-35"
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
