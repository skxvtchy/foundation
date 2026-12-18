import { router } from 'expo-router';
import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { today } from '../../dates';
import { PickedPhoto, pickPhoto, savePhoto } from '../../photos';
import { JournalScreen } from '../../screens/JournalScreen';

/** Camera first, like BeReal. Simulators have no camera, so fall back to the library. */
async function takeDailyPhoto(): Promise<PickedPhoto | null> {
  try {
    return await pickPhoto('camera');
  } catch {
    return pickPhoto('library');
  }
}

export default function JournalRoute() {
  const { entries, saveEntry, customProducts } = useApp();

  const capture = async () => {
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

  return (
    <Screen tab>
      <JournalScreen
        entries={entries}
        customProducts={customProducts}
        onCapture={capture}
        onOpen={(entry) => router.push({ pathname: '/entry', params: { id: entry.id } })}
      />
    </Screen>
  );
}
