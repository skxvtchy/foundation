import { router } from 'expo-router';
import { useEffect } from 'react';
import { Screen } from '../components/Screen';
import { PaywallScreen } from '../screens/PaywallScreen';
import { useSubscription } from '../SubscriptionContext';

/** Leave the paywall: back to where it was opened from (Glam, Try), or into the app after onboarding. */
const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function PaywallRoute() {
  const { active } = useSubscription();
  // Subscribed (or just purchased): carry on to what they were opening.
  useEffect(() => {
    if (active) leave();
  }, [active]);
  if (active) return null;
  return (
    <Screen scrolls>
      <PaywallScreen onClose={leave} />
    </Screen>
  );
}
