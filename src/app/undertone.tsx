import { PremiumOnly } from '../components/PremiumOnly';
import { router } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { UndertoneScreen } from '../screens/UndertoneScreen';

function UndertoneRouteInner() {
  const { profile, setProfile, entries } = useApp();
  if (!profile) return null;
  // Your newest face-scan photo (or failing that, your selfie) to match your undertone against.
  const scanPhoto = entries.find((e) => e.scan && e.photoUri)?.photoUri ?? profile.selfieUri;
  return (
    <Screen>
      <UndertoneScreen
        currentUndertone={profile.undertone}
        scanPhoto={scanPhoto}
        onScan={() => router.push('/scan')}
        onSave={(undertone) => setProfile({ ...profile, undertone })}
        onBack={() => router.back()}
      />
    </Screen>
  );
}

export default function UndertoneRoute() {
  return (
    <PremiumOnly icon={{ ios: 'paintpalette', android: 'palette', web: 'palette' }} title="Find your undertone" body="Do a face scan, then match your undertone on your own photo so every shade and product suits you.">
      <UndertoneRouteInner />
    </PremiumOnly>
  );
}
