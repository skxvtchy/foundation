import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { GlowUpScreen } from '../screens/GlowUpScreen';
import { useSubscription } from '../SubscriptionContext';

/** Their selfie with clearer skin. Shown after onboarding's paywall, and opened from Glam until they've had it. */
export default function GlowUpRoute() {
  const { profile, setProfile } = useApp();
  const { active } = useSubscription();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const leave = useCallback(() => (from === 'glam' && router.canGoBack() ? router.back() : router.replace('/')), [from]);
  const selfieUri = profile?.selfieUri;
  // No selfie on this phone (signed in to an older account): nothing to show.
  const skip = !!profile && !selfieUri;
  useEffect(() => {
    if (skip) leave();
  }, [skip, leave]);
  if (!profile || !selfieUri) return <Screen>{null}</Screen>;
  return (
    <Screen>
      <GlowUpScreen
        selfieUri={selfieUri}
        email={profile.email}
        premium={active}
        allowed={!!profile.aiPhotoConsent}
        onAllow={() => setProfile({ ...profile, aiPhotoConsent: true })}
        onPremium={() => router.push('/paywall')}
        onDone={leave}
      />
    </Screen>
  );
}
