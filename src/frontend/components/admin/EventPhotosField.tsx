import type { FieldDef } from '../../data/contentEntries';
import { CAPTION_MAX, eventPhotos, photosToForm, type Photo } from '../../data/eventPhotos';
import type { Uploader } from '../useUpload';
import PhotoUpload from './PhotoUpload';
import { usePhotoBatch } from './usePhotoBatch';

// An event's photos, each with a caption; the first shows first on the event page.
export default function EventPhotosField({ def, value, onChange, onUpload }: { def: FieldDef; value: string; onChange: (v: string) => void; onUpload: Uploader }) {
  const batch = usePhotoBatch(onUpload);
  const photos = eventPhotos(value);
  const id = `ce-${def.key}`;
  const set = (next: Photo[]) => onChange(photosToForm(next));
  return (
    <fieldset className="photos-field">
      <legend>{def.label}</legend>
      <small className="climb-muted">Maps, venue, pictures: everyone can see them on the event page. Use only images MMS may share, and credit the source in the caption.</small>
      {photos.map((p, i) => (
        <div className="photo-thumbs" key={p.url}>
          <img src={p.url} alt={`Upload ${i + 1}`} loading="lazy" />
          <div className="editor-field">
            <label htmlFor={`${id}-${i}`}>Caption, photo {i + 1}</label>
            <input id={`${id}-${i}`} type="text" maxLength={CAPTION_MAX} value={p.caption} disabled={batch.busy} onChange={(e) => set(photos.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)))} />
          </div>
          {i > 0 && <button type="button" className="link-button" disabled={batch.busy} aria-label={`Move photo ${i + 1} up`} onClick={() => set([...photos.slice(0, i - 1), p, photos[i - 1], ...photos.slice(i + 1)])}>↑ Move up</button>}
          <button type="button" className="link-button" disabled={batch.busy} aria-label={`Remove photo ${i + 1}`} onClick={() => set(photos.filter((_, j) => j !== i))}>Remove</button>
        </div>
      ))}
      <PhotoUpload id={id} batch={batch} onAdded={(links) => set([...photos, ...links.map((url) => ({ url }))])} />
    </fieldset>
  );
}
