import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { GlassIconButton } from '../components/GlassIconButton';
import { Screen } from '../components/Screen';
import { today } from '../dates';
import { PickedPhoto, pickPhoto, savePhoto } from '../photos';
import { JournalScreen } from '../screens/JournalScreen';

/** Camera first, like BeReal. Simulators have no camera, so fall back to the library. */
async function takeDailyPhoto(): Promise<PickedPhoto | null> {
  try {
    return await pickPhoto('camera');
  } catch {
    return pickPhoto('library');
  }
}

/** Your skincare history: day strip, streaks, calendar and timeline. Opened from the You page. */
export default function HistoryRoute() {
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
    <Screen>
      <View style={styles.top}>
        <GlassIconButton icon={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} onPress={() => router.back()} accessibilityLabel="Back" size={40} />
      </View>
      <JournalScreen
        entries={entries}
        customProducts={customProducts}
        onCapture={capture}
        onOpen={(entry) => router.push({ pathname: '/entry', params: { id: entry.id } })}
        inTabs={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 4 },
});
