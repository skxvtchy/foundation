import { router } from 'expo-router';
import { useState } from 'react';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { Screen } from '../components/Screen';
import { redeemCode, registerMyCode } from '../referral';
import { OnboardingScreen } from '../screens/OnboardingScreen';

export default function OnboardingRoute() {
  const { profile, setProfile } = useApp();
  const { session } = useAuth();
  // Editing an existing profile (opened from Profile) vs. first-run onboarding.
  const [editing] = useState(() => !!profile?.email);
  const [initialReferral] = useState(() => profile?.referredBy);
  return (
    <Screen>
      <OnboardingScreen
        initial={profile}
        defaultEmail={session?.user.email}
        onCancel={editing ? () => router.back() : undefined}
        onDone={(p) => {
          setProfile(p);
          // Best effort: saves this user's invite code and credits whoever invited them (needs Supabase).
          void registerMyCode(p.email);
          if (p.referredBy && p.referredBy !== initialReferral) void redeemCode(p.referredBy);
          if (editing) router.back();
          else router.replace('/products');
        }}
      />
    </Screen>
  );
}
