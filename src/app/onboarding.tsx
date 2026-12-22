import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { useCompleteOnboarding } from '../completeOnboarding';
import { Screen } from '../components/Screen';
import { OnboardingResult, OnboardingScreen } from '../screens/OnboardingScreen';

export default function OnboardingRoute() {
  const { profile, setPendingOnboarding } = useApp();
  const { session, devSkipped } = useAuth();
  const complete = useCompleteOnboarding();
  const { step } = useLocalSearchParams<{ step?: string }>();
  const signedIn = !!session || devSkipped;
  // Editing an existing profile (opened from Profile) vs. first-run onboarding.
  // Signed out it's always first run, even if this phone still has someone's old answers.
  const [editing] = useState(() => signedIn && !!profile?.email);
  const [initialReferral] = useState(() => profile?.referredBy);
  // Signed out, onboarding ends by creating the account: keep the answers on the phone at that step,
  // and <OnboardingFinisher> saves them once the account signs in.
  const [startedSignedOut] = useState(() => !signedIn);
  const saveDraft = useCallback((r: OnboardingResult) => setPendingOnboarding(r), [setPendingOnboarding]);
  return (
    <Screen>
      <OnboardingScreen
        initial={editing ? profile : null}
        defaultEmail={session?.user.email}
        signedIn={signedIn}
        onDraft={startedSignedOut ? saveDraft : undefined}
        startAt={__DEV__ ? step : undefined}
        // Signed out, the first step's ✕ goes back to the welcome screen.
        onCancel={editing || !signedIn ? () => router.back() : undefined}
        onDone={({ profile: p, remindersOn }) => {
          complete(p, { remindersOn, signedIn: !!session, previousReferral: initialReferral });
          if (editing) router.back();
          else router.replace('/paywall?next=glow-up');
        }}
      />
    </Screen>
  );
}
