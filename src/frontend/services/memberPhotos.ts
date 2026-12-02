// Members' shared photos (storage.rules: member-photos, any signed-in member reads). One lookup per person per visit.
import { getDownloadURL, ref } from 'firebase/storage';
import { bucket } from './uploads';

export const memberPhotoRef = (uid: string) => ref(bucket(), `member-photos/${uid}/avatar`);

const urls = new Map<string, Promise<string>>();
// The photo's link, or '' when the person has none (or hasn't shared one).
export function memberPhotoUrl(uid: string): Promise<string> {
  if (!urls.has(uid)) urls.set(uid, getDownloadURL(memberPhotoRef(uid)).catch(() => ''));
  return urls.get(uid)!;
}

export const forgetMemberPhoto = (uid: string) => urls.delete(uid);
