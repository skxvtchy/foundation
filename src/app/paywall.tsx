import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Screen } from '../components/Screen';
import { PaywallScreen } from '../screens/PaywallScreen';
import { useSubscription } from '../SubscriptionContext';

/**
 * Leave the paywall: to the glow-up after onboarding (it runs with Premium, and says how to unlock it without),
 * otherwise back to where it was opened from (Glam, Try).
 */
const leaveTo = (next?: string) => (next === 'glow-up' ? router.replace('/glow-up') : router.canGoBack() ? router.back() : router.replace('/'));

/** Closing the page while it's still sliding up leaves an invisible sheet over the app that eats every touch. */
const OPENING_MS = 700;

export default function PaywallRoute() {
  const { active } = useSubscription();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const leave = useCallback(() => leaveTo(next), [next]);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOpened(true), OPENING_MS);
    return () => clearTimeout(t);
  }, []);
  // Subscribed (or just purchased): carry on to what they were opening.
  useEffect(() => {
    if (active && opened) leave();
  }, [active, opened, leave]);
  if (active) return null;
  return (
    <Screen scrolls>
      <PaywallScreen onClose={leave} />
    </Screen>
  );
}
