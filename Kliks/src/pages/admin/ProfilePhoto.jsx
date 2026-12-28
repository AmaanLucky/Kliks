import { useEffect, useRef, useState } from 'react';
import { ImageOff, Loader2 } from 'lucide-react';
import { updateProfile } from '../../api/images';
import { usePhotos } from '../../context/PhotosContext';
import { portraitUrl } from '../../lib/photo';
import { call } from './call';
import Message from './Message';
import { ACCEPT, rejectReason } from './useUploadQueue';

export default function ProfilePhoto({ token, onSaved, onSessionEnd }) {
  const { portrait, setPortrait } = usePhotos();
  const [draft, setDraft] = useState(null); // { file, preview }
  const [previewFailed, setPreviewFailed] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const input = useRef(null);

  useEffect(() => () => draft && URL.revokeObjectURL(draft.preview), [draft]);

  const choose = (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // lets the same file be chosen again
    if (!file) return;
    const reason = rejectReason(file);
    setError(reason);
    if (reason) return;
    setPreviewFailed(false);
    setDraft({ file, preview: URL.createObjectURL(file) });
  };

  const save = async () => {
    setSaving(true);
    setError('');
    const formData = new FormData();
    formData.append('image', draft.file);
    const data = await call(updateProfile(formData, token));
    setSaving(false);
    if (data.status === 401) return onSessionEnd(data.error);
    if (data.error) return setError(`Your profile photo was not changed. ${data.error}`);
    setPortrait(data.src);
    setDraft(null);
    onSaved();
  };

  return (
    <section aria-labelledby="profile-heading" className="mb-14">
      <h2 id="profile-heading" className="mb-5 font-display text-2xl font-medium">Profile photo</h2>
      <div className="flex flex-wrap items-center gap-6">
        {draft && previewFailed ? (
          <div className="flex h-40 w-32 flex-col items-center justify-center gap-2 rounded-md bg-surface text-xs text-muted">
            <ImageOff className="h-5 w-5" aria-hidden="true" /> No preview
          </div>
        ) : (
          <img
            src={draft ? draft.preview : portraitUrl(portrait, 320)}
            alt={draft ? 'New profile photo' : 'Current profile photo'}
            onError={draft ? () => setPreviewFailed(true) : undefined}
            className="h-40 w-32 rounded-md bg-surface object-cover"
          />
        )}
        <div className="min-w-0 max-w-md flex-1 basis-64 space-y-4">
          <p className="text-sm text-muted">
            Shown in the About section, not in the gallery. The site crops it to an upright shape around your face.
          </p>
          <input ref={input} type="file" accept={ACCEPT} onChange={choose} className="hidden" aria-label="Profile photo file" />
          <div className="flex flex-wrap gap-3">
            {draft ? (
              <>
                <button type="button" className="btn-primary" disabled={saving} onClick={save}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {saving ? 'Saving…' : 'Save profile photo'}
                </button>
                <button type="button" className="btn-outline" disabled={saving} onClick={() => { setDraft(null); setError(''); }}>
                  Cancel
                </button>
              </>
            ) : (
              <button type="button" className="btn-outline" onClick={() => input.current.click()}>
                Change profile photo
              </button>
            )}
          </div>
          {error && <Message>{error}</Message>}
        </div>
      </div>
    </section>
  );
}
