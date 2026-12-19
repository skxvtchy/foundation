import { useApp } from './AppDataContext';
import { today } from './dates';
import { PickedPhoto, pickPhoto, savePhoto } from './photos';

/** Camera first, like BeReal. Simulators have no camera, so fall back to the library. */
async function takeDailyPhoto(): Promise<PickedPhoto | null> {
  try {
    return await pickPhoto('camera');
  } catch {
    return pickPhoto('library');
  }
}

/** Takes today's skin photo and attaches it to today's entry (or starts one). */
export function useCaptureToday() {
  const { entries, saveEntry } = useApp();
  return async () => {
    const photo = await takeDailyPhoto();
    if (!photo) return;
    const uri = await savePhoto(photo.uri);
    // Attach to today's entry if there is one without a photo; otherwise start a new one.
    const existing = entries.find((e) => e.date === today() && !e.photoUri && !e.lookId);
    saveEntry(
      existing
        ? { ...existing, photoUri: uri }
        : { id: String(Date.now()), date: today(), photoUri: uri, note: '', productIds: [] },
    );
  };
}
