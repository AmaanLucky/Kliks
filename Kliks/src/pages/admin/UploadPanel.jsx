import { useEffect, useState } from 'react';
import { CheckCircle, ImageOff, Loader2, Upload, X } from 'lucide-react';
import Message from './Message';
import PhotoFields from './PhotoFields';
import { ACCEPT } from './useUploadQueue';

const hasFiles = (e) => e.dataTransfer?.types.includes('Files');
const megabytes = (bytes) => `${Math.max(0.1, bytes / 1024 / 1024).toFixed(1)} MB`;

function QueueItem({ item, onChange, onRemove }) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const locked = item.status === 'uploading' || item.status === 'done';

  return (
    <li className="grid grid-cols-[5rem_minmax(0,1fr)_2.75rem] gap-x-4 gap-y-4 border-t border-line py-6 sm:grid-cols-[8rem_minmax(0,1fr)_2.75rem]">
      <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg bg-surface text-muted sm:row-span-2">
        {previewFailed ? (
          <span className="flex flex-col items-center gap-1 text-xs">
            <ImageOff className="h-5 w-5" aria-hidden="true" />
            No preview
          </span>
        ) : (
          <img
            src={item.preview}
            alt=""
            decoding="async"
            className="h-full w-full object-cover"
            onError={() => setPreviewFailed(true)}
          />
        )}
      </div>
      <div className="min-w-0 self-center text-sm sm:self-start">
        <p className="break-all text-muted">{item.file.name} ({megabytes(item.file.size)})</p>
        <div className="mt-1">
          {item.status === 'uploading' && (
            <p className="flex items-center gap-2 font-medium">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Uploading…
            </p>
          )}
          {item.status === 'done' && (
            <p className="flex items-center gap-2 font-medium text-success">
              <CheckCircle className="h-4 w-4" aria-hidden="true" /> Uploaded
            </p>
          )}
          {item.status === 'failed' && <Message>{item.error}</Message>}
        </div>
      </div>
      <button
        type="button"
        className="flex h-11 w-11 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink disabled:opacity-40"
        aria-label={`Remove ${item.file.name} from the queue`}
        onClick={onRemove}
        disabled={locked}
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>
      <div className="col-span-3 sm:col-span-2 sm:col-start-2">
        <PhotoFields values={item} onChange={onChange} disabled={locked} />
      </div>
    </li>
  );
}

export default function UploadPanel({ queue, onUpload }) {
  const { items, progress } = queue;
  const [over, setOver] = useState(false);
  const [rejected, setRejected] = useState([]);
  const count = progress ? progress.total : items.length;

  // A file dropped beside the drop zone would otherwise replace the page and lose the queue.
  useEffect(() => {
    const block = (e) => hasFiles(e) && e.preventDefault();
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

  const add = (files) => setRejected(queue.add([...files]));

  return (
    <section aria-labelledby="upload-heading" className="mb-14">
      <h2 id="upload-heading" className="mb-4 font-display text-2xl font-medium">Upload photos</h2>
      <label
        onDragOver={(e) => hasFiles(e) && setOver(true)}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed px-5 py-8 text-center transition-colors focus-within:border-ink hover:border-ink ${
          over ? 'border-ink bg-surface' : 'border-muted/60'
        }`}
      >
        <Upload className="h-6 w-6" aria-hidden="true" />
        <span className="font-semibold">Choose photos or drop them here</span>
        <span className="text-sm text-muted">JPEG, PNG, WebP, AVIF or HEIC, up to 25 MB each</span>
        <input
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => {
            add(e.target.files);
            e.target.value = '';
          }}
        />
      </label>

      {rejected.length > 0 && (
        <div className="mt-4 space-y-2">
          {rejected.map((text, i) => <Message key={i}>{text}</Message>)}
        </div>
      )}

      {items.length > 0 && (
        <form
          noValidate
          className="mt-6"
          onSubmit={(e) => {
            e.preventDefault();
            onUpload();
          }}
        >
          <ul>
            {items.map((item) => (
              <QueueItem
                key={item.id}
                item={item}
                onChange={(fields) => queue.patch(item.id, fields)}
                onRemove={() => queue.remove(item.id)}
              />
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
            <button type="submit" className="btn-primary" disabled={Boolean(progress)}>
              {progress ? 'Uploading…' : `Upload ${count} ${count === 1 ? 'photo' : 'photos'}`}
            </button>
            {!progress && (
              <button type="button" className="btn-outline" onClick={queue.clear}>Clear queue</button>
            )}
            <p role="status" className="text-sm text-muted">
              {progress && `Photo ${progress.current} of ${progress.total}`}
            </p>
          </div>
        </form>
      )}
    </section>
  );
}
