import { useEffect, useState, type ChangeEvent } from 'react';
import { uploadErrorText } from '../lib/uploadError';
import { myPhoto, removePhoto, savePhoto, type MyPhoto } from '../services/profilePhoto';
import UploadProgress from './UploadProgress';
import { useUpload } from './useUpload';
import ConfirmButton from './ConfirmButton';

// Saves at once, apart from the details form. Signed-in members see a new photo in chats and tasks.
// `forMember`: an admin adding or changing someone else's photo (users list).
export default function ProfilePhoto({ uid, forMember = false, onBusyChange }: { uid: string; forMember?: boolean; onBusyChange?: (busy: boolean) => void }) {
  const inputId = forMember ? `photo-${uid}` : 'd-photo';
  const [photo, setPhoto] = useState<MyPhoto>({ url: '', shared: false });
  const { url } = photo;
  const [state, setState] = useState({ busy: false, message: '' });
  const upload = useUpload();
  useEffect(() => {
    myPhoto(uid).then(setPhoto, () => setPhoto({ url: '', shared: false }));
  }, [uid]);

  const run = async (task: () => Promise<MyPhoto>) => {
    setState({ busy: true, message: '' });
    onBusyChange?.(true);
    try {
      setPhoto(await task());
      setState({ busy: false, message: '' });
    } catch (err) {
      setState({ busy: false, message: `Not saved. ${uploadErrorText(err)}` });
    } finally {
      onBusyChange?.(false);
    }
  };
  const remove = async () => {
    try { await removePhoto(uid); } catch (err) { throw new Error(uploadErrorText(err), { cause: err }); }
    setPhoto({ url: '', shared: false });
    setState({ busy: false, message: '' });
  };
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return setState({ busy: false, message: 'Choose an image file.' });
    void run(() => upload.run((p) => savePhoto(uid, file, p)));
  };

  return (
    <div className="profile-photo">
      {url ? <img src={url} alt={forMember ? 'Member photo' : 'Your profile'} width="96" height="96" /> : <span className="profile-photo-empty" aria-hidden="true">No photo</span>}
      <div>
        <label htmlFor={inputId}>{url ? 'Change photo' : 'Add photo'}</label>
        <input id={inputId} type="file" accept="image/*" disabled={state.busy} onChange={pick} />
        {url && <ConfirmButton className="link-button" label="Remove" title={forMember ? 'Remove this member’s photo?' : 'Remove your photo?'} confirm="Remove photo" disabled={state.busy} action={remove}><p>It disappears from the profile, chats and tasks. You can upload one again any time.</p></ConfirmButton>}
        {!forMember && <p className="climb-muted">{url && !photo.shared
          ? 'Only you and the officers see this photo. Upload it again to show it beside your name in chats and tasks.'
          : 'Signed-in members see your photo beside your name in chats and tasks. It is never shown on public pages.'}</p>}
        <UploadProgress value={upload.progress} label="Uploading photo" />
        {state.message && <p role="alert" className="field-error">{state.message}</p>}
      </div>
    </div>
  );
}
