import { useDeferredValue, useMemo } from 'react';
import { Pencil, Search, Star, Trash2 } from 'lucide-react';
import { CATEGORIES, categoryLabel, imageUrl } from '../../lib/photo';

const iconButton =
  'flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-surface';

/** Searchable grid of every photo. `filter` is { text, category } and is owned by the dashboard. */
export default function PhotoGrid({ photos, filter, onFilter, onEdit, onDelete, onToggleFeatured }) {
  const text = useDeferredValue(filter.text).trim().toLowerCase();
  const shown = useMemo(
    () =>
      photos.filter(
        (p) =>
          (!filter.category || p.category === (filter.category === 'none' ? '' : filter.category)) &&
          `${p.title}\n${p.location}`.toLowerCase().includes(text),
      ),
    [photos, filter.category, text],
  );

  return (
    <>
      <div className="mb-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_16rem]">
        <div>
          <label htmlFor="photo-search" className="field-label">Search title or location</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="photo-search"
              type="search"
              className="field pl-11"
              value={filter.text}
              onChange={(e) => onFilter({ ...filter, text: e.target.value })}
            />
          </div>
        </div>
        <div>
          <label htmlFor="photo-category" className="field-label">Category</label>
          <select
            id="photo-category"
            className="field"
            value={filter.category}
            onChange={(e) => onFilter({ ...filter, category: e.target.value })}
          >
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            <option value="none">No category</option>
          </select>
        </div>
      </div>

      <p role="status" className="mb-6 text-sm text-muted">
        {shown.length === photos.length
          ? `${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}`
          : `${shown.length} of ${photos.length} photos`}
      </p>

      {shown.length === 0 ? (
        <div className="py-12 text-center text-muted">
          {photos.length === 0 ? (
            <p>No photos yet. Upload the first one above.</p>
          ) : (
            <>
              <p className="mb-4">No photos match this search.</p>
              <button type="button" className="btn-outline" onClick={() => onFilter({ text: '', category: '' })}>
                Show all photos
              </button>
            </>
          )}
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4 xl:grid-cols-5">
          {shown.map((photo) => (
            <li key={photo.id} className="flex min-w-0 flex-col">
              <img
                src={imageUrl(photo.src, 'w-400,q-70')}
                alt={photo.title}
                loading="lazy"
                decoding="async"
                className="aspect-square w-full rounded-lg bg-surface object-cover"
              />
              <h3 className="mt-3 break-words text-sm font-semibold">{photo.title}</h3>
              <p className="mt-0.5 break-words text-sm text-muted">
                {[categoryLabel(photo.category) || 'No category', photo.location].filter(Boolean).join(', ')}
              </p>
              <div className="-ml-3 mt-auto flex pt-1">
                <button
                  type="button"
                  className={iconButton}
                  aria-pressed={photo.featured}
                  aria-label={`Featured: ${photo.title}`}
                  title={photo.featured ? 'Remove from featured' : 'Mark as featured'}
                  onClick={() => onToggleFeatured(photo)}
                >
                  <Star className={`h-5 w-5 ${photo.featured ? 'fill-primary text-primary' : 'text-muted'}`} aria-hidden="true" />
                </button>
                <button type="button" className={iconButton} aria-label={`Edit ${photo.title}`} title="Edit" onClick={() => onEdit(photo)}>
                  <Pencil className="h-5 w-5" aria-hidden="true" />
                </button>
                <button type="button" className={`${iconButton} text-danger`} aria-label={`Delete ${photo.title}`} title="Delete" onClick={() => onDelete(photo)}>
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
