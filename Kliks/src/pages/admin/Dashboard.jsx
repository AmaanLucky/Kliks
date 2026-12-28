import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowUpDown, Loader2, LogOut, X } from 'lucide-react';
import { getAllImages, updateImage } from '../../api/images';
import { enrich } from '../../lib/photo';
import ArrangeGrid from './ArrangeGrid';
import { call } from './call';
import Message from './Message';
import { DeleteDialog, EditDialog } from './PhotoDialogs';
import PhotoGrid from './PhotoGrid';
import ProfilePhoto from './ProfilePhoto';
import Stats from './Stats';
import UploadPanel from './UploadPanel';
import { useSlow } from './useSlow';

const photoCount = (n) => `${n} ${n === 1 ? 'photo' : 'photos'}`;

export default function Dashboard({ token, queue, onLogout, onSessionEnd }) {
  const [images, setImages] = useState(null); // records as the API returns them
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState({ text: '', category: '' });
  const [arranging, setArranging] = useState(false);
  const [dialog, setDialog] = useState(null); // { type: 'edit' | 'delete', photo }
  const [notice, setNotice] = useState(null); // { tone, text }
  const heading = useRef(null);
  const toggling = useRef(new Set());

  const photos = useMemo(() => images?.map(enrich), [images]);
  const loading = !images && !loadError;
  const slow = useSlow(loading);
  const uploading = Boolean(queue.progress);
  const filtered = Boolean(filter.text.trim() || filter.category);

  const load = useCallback(async () => {
    setLoadError('');
    const result = await call(getAllImages().catch((err) => {
      // fetch() rejects with a TypeError when the server is unreachable; other errors carry the server's message.
      if (err instanceof TypeError) throw err;
      return { error: err.message };
    }));
    if (result.error) setLoadError(result.error);
    else setImages(result);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (notice?.tone !== 'success') return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (!uploading) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [uploading]);

  const succeed = (text) => setNotice({ tone: 'success', text });
  const merge = (id, fields) =>
    setImages((all) => all.map((img) => (img.id === id ? { ...img, ...fields } : img)));

  const upload = async () => {
    setNotice(null);
    const result = await queue.run({
      token,
      onSessionEnd,
      onUploaded: (image) => setImages((all) => all && [image, ...all]),
    });
    if (!result) return;
    if (result.failed) {
      setNotice({
        tone: 'error',
        text: `${result.uploaded ? `${photoCount(result.uploaded)} uploaded. ` : ''}${photoCount(result.failed)} did not upload. See the reason in the upload list.`,
      });
    } else if (result.uploaded) succeed(`${photoCount(result.uploaded)} uploaded`);
  };

  const toggleFeatured = async (photo) => {
    if (toggling.current.has(photo.id)) return;
    toggling.current.add(photo.id);
    const featured = !photo.featured;
    merge(photo.id, { featured });
    const data = await call(updateImage(photo.id, { featured }, token));
    toggling.current.delete(photo.id);
    if (data.status === 401) return onSessionEnd(data.error);
    if (data.error) {
      merge(photo.id, { featured: photo.featured });
      return setNotice({ tone: 'error', text: `${photo.title} was not changed. ${data.error}` });
    }
    succeed(featured ? `${photo.title} is now featured` : `${photo.title} is no longer featured`);
  };

  // The heading stays mounted in both modes, so it is a safe place for focus when a button disappears.
  const setMode = (on) => {
    flushSync(() => {
      setNotice(null);
      setArranging(on);
    });
    heading.current.focus({ preventScroll: true });
    heading.current.scrollIntoView({ behavior: 'instant' });
  };

  return (
    <div className="shell pb-28 pt-24 sm:pt-28">
      <div className="mb-10 flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-medium tracking-tight sm:text-4xl">Manage photos</h1>
        <button type="button" className="btn-outline shrink-0 px-5" onClick={onLogout}>
          <LogOut className="h-4 w-4" aria-hidden="true" /> Log out
        </button>
      </div>

      {!arranging && (
        <>
          <UploadPanel queue={queue} onUpload={upload} />
          <ProfilePhoto token={token} onSaved={() => succeed('Profile photo changed')} onSessionEnd={onSessionEnd} />
          <Stats token={token} photos={photos} onSessionEnd={onSessionEnd} />
        </>
      )}

      <section aria-labelledby="library-heading">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h2 id="library-heading" ref={heading} tabIndex={-1} className="scroll-mt-6 font-display text-2xl font-medium !outline-none">
            {arranging ? 'Arrange photos' : 'Library'}
          </h2>
          {!arranging && photos?.length > 1 && (
            <div className="flex flex-wrap items-center gap-3">
              {(filtered || uploading) && (
                <p id="arrange-hint" className="text-sm text-muted">
                  {uploading ? 'You can arrange once uploads finish' : 'Clear the search and category to arrange'}
                </p>
              )}
              <button
                type="button"
                className="btn-outline px-5"
                disabled={filtered || uploading}
                aria-describedby={filtered || uploading ? 'arrange-hint' : undefined}
                onClick={() => setMode(true)}
              >
                <ArrowUpDown className="h-4 w-4" aria-hidden="true" /> Arrange
              </button>
            </div>
          )}
        </div>

        {loading && (
          <p role="status" className="flex items-center gap-3 py-12 text-muted">
            <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
            {slow ? 'The server is waking up. This can take up to a minute.' : 'Loading photos…'}
          </p>
        )}
        {loadError && (
          <div className="space-y-4 py-8">
            <Message>{`Photos did not load. ${loadError}`}</Message>
            <button type="button" className="btn-outline" onClick={load}>Try again</button>
          </div>
        )}
        {photos &&
          (arranging ? (
            <ArrangeGrid
              photos={photos}
              token={token}
              onCancel={() => setMode(false)}
              onSaved={(order) => {
                setImages((all) => order.map((id) => all.find((img) => img.id === id)));
                setMode(false);
                succeed('New order saved');
              }}
              onSessionEnd={onSessionEnd}
            />
          ) : (
            <PhotoGrid
              photos={photos}
              filter={filter}
              onFilter={setFilter}
              onEdit={(photo) => setDialog({ type: 'edit', photo })}
              onDelete={(photo) => setDialog({ type: 'delete', photo })}
              onToggleFeatured={toggleFeatured}
            />
          ))}
      </section>

      {dialog?.type === 'edit' && (
        <EditDialog
          photo={dialog.photo}
          token={token}
          onClose={() => setDialog(null)}
          onSaved={(fields) => {
            merge(dialog.photo.id, fields);
            setDialog(null);
            succeed('Changes saved');
          }}
          onSessionEnd={onSessionEnd}
        />
      )}
      {dialog?.type === 'delete' && (
        <DeleteDialog
          photo={dialog.photo}
          token={token}
          onClose={() => setDialog(null)}
          onDeleted={() => {
            setImages((all) => all.filter((img) => img.id !== dialog.photo.id));
            setDialog(null);
            succeed(`${dialog.photo.title} deleted`);
            requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
          }}
          onSessionEnd={onSessionEnd}
        />
      )}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center p-4">
        {notice && (
          <div className="pointer-events-auto flex max-w-xl items-center gap-2 rounded-xl border border-line bg-bg py-1 pl-4 pr-1 shadow-lg">
            <Message tone={notice.tone}>{notice.text}</Message>
            <button
              type="button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink"
              aria-label="Dismiss message"
              onClick={() => setNotice(null)}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
