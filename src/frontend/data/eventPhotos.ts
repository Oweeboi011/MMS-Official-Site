// An event's photos (maps, posters, pictures): rows of { url, caption } kept as JSON text in its calendar entry.
import { rowsFromForm, rowsToForm } from './records';

export interface Photo { url: string; caption?: string }
export const CAPTION_MAX = 200;

export const eventPhotos = (stored: unknown): Photo[] => rowsFromForm(stored)
  .map((r) => ({ url: String(r.url ?? '').trim(), caption: String(r.caption ?? '') }))
  .filter((p) => /^https:\/\//i.test(p.url));

// No photos = not filled in.
export const photosToForm = (photos: Photo[]): string => (photos.length ? rowsToForm(photos.map((p) => ({ url: p.url, caption: p.caption ?? '' }))) : '');
