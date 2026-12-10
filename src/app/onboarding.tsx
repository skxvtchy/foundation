import { router } from 'expo-router';
import { useState } from 'react';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { Screen } from '../components/Screen';
import { OnboardingScreen } from '../screens/OnboardingScreen';

export default function OnboardingRoute() {
  const { profile, setProfile } = useApp();
  const { session } = useAuth();
  // Editing an existing profile (opened from Profile) vs. first-run onboarding.
  const [editing] = useState(() => !!profile?.email);
  return (
    <Screen>
      <OnboardingScreen
        initial={profile}
        defaultEmail={session?.user.email}
        onCancel={editing ? () => router.back() : undefined}
        onDone={(p) => {
          setProfile(p);
          if (editing) router.back();
          else router.replace('/products');
        }}
      />
    </Screen>
  );
}
