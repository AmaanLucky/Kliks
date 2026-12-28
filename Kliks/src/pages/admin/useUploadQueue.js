import { useEffect, useRef, useState } from 'react';
import { uploadImage } from '../../api/images';
import { COORDS_ERROR, parseCoords } from '../../lib/coords';
import { call } from './call';

const EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'avif', 'heic', 'heif'];
const MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif'];
const MAX_BYTES = 25 * 1024 * 1024;

export const ACCEPT = [...EXTENSIONS.map((e) => `.${e}`), ...MIME_TYPES].join(',');

// HEIC files often arrive with an empty type, so either the extension or the type is enough.
const isPhoto = (file) =>
  EXTENSIONS.includes(file.name.split('.').pop().toLowerCase()) || MIME_TYPES.includes(file.type);

/** Why a file can't be uploaded, or '' if it can. */
export const rejectReason = (file) => {
  if (!isPhoto(file)) return `${file.name} is not a supported photo type.`;
  if (file.size > MAX_BYTES) return `${file.name} is larger than 25 MB.`;
  return '';
};

const titleFromName = (name) => {
  const words = name
    .replace(/\.[^.]+$/, '')
    .replace(/\s*\(\d+\)$/, '')
    .replace(/[_\-.\s]+/g, ' ')
    .trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

let nextId = 0;

/** Files waiting to upload. Lives above the login check, so an expired session does not lose the queue. */
export function useUploadQueue() {
  const [items, setItems] = useState([]);
  const [progress, setProgress] = useState(null); // { current, total } while uploading
  const latest = useRef([]);
  const running = useRef(false);

  const change = (next) => {
    latest.current
      .filter((old) => !next.some((item) => item.id === old.id))
      .forEach((old) => URL.revokeObjectURL(old.preview));
    latest.current = next;
    setItems(next);
  };

  const patch = (id, fields) =>
    change(latest.current.map((item) => (item.id === id ? { ...item, ...fields } : item)));

  useEffect(
    () => () => {
      latest.current.forEach((item) => URL.revokeObjectURL(item.preview));
      latest.current = [];
    },
    [],
  );

  /** Returns a message for each file that was turned away. */
  const add = (files) => {
    const rejected = [];
    const accepted = [];
    for (const file of files) {
      const reason = rejectReason(file);
      if (reason) rejected.push(reason);
      else {
        accepted.push({
          id: ++nextId,
          file,
          preview: URL.createObjectURL(file),
          title: titleFromName(file.name),
          category: '',
          location: '',
          position: '',
          featured: false,
          status: 'waiting', // waiting | uploading | done | failed
          error: '',
        });
      }
    }
    change([...latest.current, ...accepted]);
    return rejected;
  };

  const run = async ({ token, onUploaded, onSessionEnd }) => {
    if (running.current) return null;
    running.current = true;
    const ids = latest.current.map((item) => item.id);
    const result = { uploaded: 0, failed: 0 };

    for (const [index, id] of ids.entries()) {
      const item = latest.current.find((i) => i.id === id);
      if (!item) continue;
      setProgress({ current: index + 1, total: ids.length });
      if (!item.title.trim()) {
        patch(id, { status: 'failed', error: 'Add a title, then try again.' });
        result.failed++;
        continue;
      }
      const coords = parseCoords(item.position);
      if (coords === undefined) {
        patch(id, { status: 'failed', error: COORDS_ERROR });
        result.failed++;
        continue;
      }

      patch(id, { status: 'uploading', error: '' });
      const form = new FormData();
      form.append('title', item.title.trim());
      form.append('category', item.category);
      form.append('location', item.location.trim());
      form.append('featured', String(item.featured));
      if (coords) {
        form.append('lat', coords.lat);
        form.append('lng', coords.lng);
      }
      form.append('image', item.file);
      const data = await call(uploadImage(form, token));

      if (!latest.current.some((i) => i.id === id)) break; // cleared by logging out
      if (data.status === 401) {
        patch(id, { status: 'failed', error: 'Not uploaded because the session ended.' });
        onSessionEnd(data.error);
        break;
      }
      if (data.error) {
        patch(id, { status: 'failed', error: data.error });
        result.failed++;
      } else {
        patch(id, { status: 'done' });
        result.uploaded++;
        onUploaded(data);
      }
    }

    change(latest.current.filter((item) => item.status !== 'done'));
    setProgress(null);
    running.current = false;
    return result;
  };

  return {
    items,
    progress,
    add,
    patch,
    run,
    remove: (id) => change(latest.current.filter((item) => item.id !== id)),
    clear: () => change([]),
  };
}
