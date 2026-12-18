import { router } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { EditProfileScreen } from '../screens/EditProfileScreen';

export default function EditProfileRoute() {
  const { profile, setProfile } = useApp();
  if (!profile) return null;
  return (
    <Screen>
      <EditProfileScreen profile={profile} onSave={setProfile} onClose={() => router.back()} />
    </Screen>
  );
}
