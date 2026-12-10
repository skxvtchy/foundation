import { router } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { UndertoneScreen } from '../screens/UndertoneScreen';

export default function UndertoneRoute() {
  const { profile, setProfile } = useApp();
  if (!profile) return null;
  return (
    <Screen>
      <UndertoneScreen
        currentUndertone={profile.undertone}
        onSave={(undertone) => setProfile({ ...profile, undertone })}
        onBack={() => router.back()}
      />
    </Screen>
  );
}
