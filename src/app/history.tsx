import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { GlassIconButton } from '../components/GlassIconButton';
import { Screen } from '../components/Screen';
import { JournalScreen } from '../screens/JournalScreen';
import { useCaptureToday } from '../useCaptureToday';

/** Your skincare history: day strip, streaks, calendar and timeline. Opened from your profile. */
export default function HistoryRoute() {
  const { entries, customProducts } = useApp();
  const capture = useCaptureToday();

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
        onOpenDay={(date) => router.push({ pathname: '/entry', params: { date } })}
        inTabs={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 4 },
});
