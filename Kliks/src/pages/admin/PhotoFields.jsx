import { useId } from 'react';
import { placeCoords } from '../../data/places';
import { CATEGORIES } from '../../lib/photo';

/** Title, category, location, map position and featured inputs, shared by the upload queue and the edit dialog. */
export default function PhotoFields({ values, onChange, disabled }) {
  const id = useId();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="field-label" htmlFor={`${id}-title`}>Title</label>
        <input
          id={`${id}-title`}
          className="field"
          value={values.title}
          maxLength={200}
          onChange={(e) => onChange({ title: e.target.value })}
          disabled={disabled}
          required
        />
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-category`}>Category</label>
        <select
          id={`${id}-category`}
          className="field"
          value={values.category}
          onChange={(e) => onChange({ category: e.target.value })}
          disabled={disabled}
        >
          <option value="">No category</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>{c.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="field-label" htmlFor={`${id}-location`}>Location (optional)</label>
        <input
          id={`${id}-location`}
          className="field"
          value={values.location}
          maxLength={200}
          onChange={(e) => onChange({ location: e.target.value })}
          disabled={disabled}
        />
      </div>
      <div className="sm:col-span-2">
        <label className="field-label" htmlFor={`${id}-position`}>Map position (optional)</label>
        <input
          id={`${id}-position`}
          className="field"
          value={values.position}
          maxLength={60}
          placeholder="17.3616, 78.4747"
          aria-describedby={`${id}-position-hint`}
          onChange={(e) => onChange({ position: e.target.value })}
          disabled={disabled}
        />
        <p id={`${id}-position-hint`} className="mt-2 text-sm text-muted">
          {!values.position.trim() && placeCoords[values.location.trim()]
            ? 'This location is already on the map. Leave this empty unless you want to move it.'
            : 'In Google Maps, right-click the spot and click the two numbers to copy them, then paste them here. Everyone can see this, so avoid private homes.'}
        </p>
      </div>
      <label className="flex min-h-[44px] items-center gap-3 text-sm font-medium sm:col-span-2 sm:justify-self-start">
        <input
          type="checkbox"
          className="h-5 w-5 accent-navy dark:accent-accent"
          checked={values.featured}
          onChange={(e) => onChange({ featured: e.target.checked })}
          disabled={disabled}
        />
        Featured
      </label>
    </div>
  );
}
