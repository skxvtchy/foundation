import { File } from 'expo-file-system';
import { supabase } from './lib/supabase';
import { journalDir } from './photos';

/**
 * Journal, scan and Glam photos backed up to the private `user-photos` bucket. The phone's copy in the
 * documents folder stays the one the app shows; the bucket copy is only for restoring. A photo is known
 * by its file name, which is the same on every phone: `<user id>/<name>` in the bucket and
 * `Documents/journal/<name>` on the phone.
 */
const BUCKET = 'user-photos';

/** The file name of a photo saved in the app's documents folder. */
export function photoName(uri: string): string {
  return decodeURIComponent(uri.split('?')[0].split('/').pop() ?? '');
}

/** Where a photo with this name lives (or will live, once restored) on this phone. */
export function localPhotoUri(name: string): string {
  return new File(journalDir(), name).uri;
}

function contentType(name: string) {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'png') return 'image/png';
  if (ext === 'heic' || ext === 'heif' || ext === 'webp') return `image/${ext}`;
  return 'image/jpeg';
}

/**
 * Uploads the phone's copy. Returns false if the phone no longer has the file (nothing to back up);
 * throws on a network or server error so the caller retries later.
 */
export async function uploadPhoto(userId: string, uri: string): Promise<boolean> {
  const name = photoName(uri);
  // iOS can move the app's documents folder on an update, leaving saved uris stale; the name still finds it.
  let file = new File(uri);
  if (!file.exists) file = new File(journalDir(), name);
  if (!file.exists) return false;
  const body = await (await fetch(file.uri)).arrayBuffer();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(`${userId}/${name}`, body, { contentType: contentType(name), upsert: true });
  if (error) throw new Error(error.message);
  return true;
}

/** Removes backed-up photos nothing points at any more. Throws on failure. */
export async function removePhotos(userId: string, names: string[]) {
  if (!names.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(names.map((n) => `${userId}/${n}`));
  if (error) throw new Error(error.message);
}

/**
 * Downloads every named photo this phone is missing. Best effort: a photo that fails stays missing and
 * is tried again the next time the app starts. Returns how many are still missing.
 */
export async function restorePhotos(userId: string, names: string[]): Promise<number> {
  const missing = [...new Set(names)].filter((n) => n && !new File(journalDir(), n).exists);
  if (!missing.length) return 0;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(missing.map((n) => `${userId}/${n}`), 600);
  if (error || !data) return missing.length;
  let failed = 0;
  // A few at a time: a restore can be hundreds of photos.
  for (let i = 0; i < data.length; i += 4) {
    const batch = data.slice(i, i + 4);
    const results = await Promise.allSettled(
      batch.map(async (d, j) => {
        if (!d.signedUrl) throw new Error(d.error ?? 'not found');
        await File.downloadFileAsync(d.signedUrl, new File(journalDir(), d.path?.split('/').pop() ?? missing[i + j]), { idempotent: true });
      }),
    );
    failed += results.filter((r) => r.status === 'rejected').length;
  }
  return failed;
}
