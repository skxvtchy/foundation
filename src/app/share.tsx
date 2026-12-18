import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { ShareScreen } from '../screens/ShareScreen';

export default function ShareRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp();
  const entry = app.entries.find((e) => e.id === id);
  const done = () => router.dismissTo('/journal');
  if (!entry) return null;
  return (
    <Screen>
      <ShareScreen entry={entry} customProducts={app.customProducts} onDone={done} />
    </Screen>
  );
}
