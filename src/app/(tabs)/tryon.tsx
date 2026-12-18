import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { TryOnScreen } from '../../screens/TryOnScreen';

export default function TryOnRoute() {
  const { profile, saveEntry, setProfile } = useApp();
  if (!profile) return null;
  return (
    <Screen tab>
      <TryOnScreen
        profile={profile}
        onSaveToJournal={saveEntry}
        onAiConsent={(aiPhotoConsent) => setProfile({ ...profile, aiPhotoConsent })}
      />
    </Screen>
  );
}
