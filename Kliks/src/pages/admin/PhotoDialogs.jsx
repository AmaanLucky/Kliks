import { useId, useLayoutEffect, useRef, useState } from 'react';
import { deleteImage, updateImage } from '../../api/images';
import { COORDS_ERROR, formatCoords, parseCoords } from '../../lib/coords';
import { imageUrl } from '../../lib/photo';
import { call } from './call';
import Message from './Message';
import PhotoFields from './PhotoFields';

function Dialog({ title, busy, onClose, children }) {
  const ref = useRef(null);
  const titleId = useId();

  // Closing before React removes the element lets the browser put focus back on the opener.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      // Browsers let a repeated Escape close the dialog regardless of onCancel.
      onClose={() => !ref.current?.open && onClose()}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overscroll-contain rounded-2xl border border-line bg-bg p-5 text-ink backdrop:bg-navy-deep/75 sm:p-7"
    >
      <h2 id={titleId} className="mb-5 font-display text-2xl font-medium">{title}</h2>
      {children}
    </dialog>
  );
}

function Preview({ photo }) {
  return (
    <img
      src={imageUrl(photo.src, 'w-400,q-70')}
      alt={photo.title}
      className="h-24 w-24 shrink-0 rounded-lg bg-surface object-cover"
    />
  );
}

export function EditDialog({ photo, token, onClose, onSaved, onSessionEnd }) {
  const [values, setValues] = useState({
    title: photo.title,
    category: photo.category,
    location: photo.location,
    position: formatCoords(photo.coords),
    featured: photo.featured,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (e) => {
    e.preventDefault();
    const { position, ...rest } = values;
    const coords = parseCoords(position);
    const changes = { ...rest, title: values.title.trim(), location: values.location.trim(), coords };
    if (!changes.title) return setError('Add a title.');
    if (coords === undefined) return setError(COORDS_ERROR);
    setSaving(true);
    setError('');
    const data = await call(updateImage(photo.id, changes, token));
    if (data.status === 401) return onSessionEnd(data.error);
    if (data.error) {
      setSaving(false);
      return setError(data.error);
    }
    onSaved({ ...changes, ...data });
  };

  return (
    <Dialog title="Edit photo" busy={saving} onClose={onClose}>
      <form onSubmit={save} className="space-y-5">
        <Preview photo={photo} />
        <PhotoFields
          values={values}
          onChange={(fields) => setValues((v) => ({ ...v, ...fields }))}
          disabled={saving}
        />
        {error && <Message>{error}</Message>}
        <div className="flex flex-wrap gap-3">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button type="button" className="btn-outline" onClick={onClose} disabled={saving}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
}

export function DeleteDialog({ photo, token, onClose, onDeleted, onSessionEnd }) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    setDeleting(true);
    setError('');
    const data = await call(deleteImage(photo.id, token));
    if (data.status === 401) return onSessionEnd(data.error);
    if (data.error) {
      setDeleting(false);
      return setError(data.error);
    }
    onDeleted();
  };

  return (
    <Dialog title="Delete this photo?" busy={deleting} onClose={onClose}>
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <Preview photo={photo} />
          <div className="min-w-0">
            <p className="break-words font-medium">{photo.title}</p>
            <p className="mt-1 text-sm text-muted">It will be removed from the site for good.</p>
          </div>
        </div>
        {error && <Message>{error}</Message>}
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn-outline" onClick={onClose} disabled={deleting}>Keep photo</button>
          <button type="button" className="btn-danger" onClick={remove} disabled={deleting}>
            {deleting ? 'Deleting…' : 'Delete photo'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
