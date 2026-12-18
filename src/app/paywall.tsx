import { Redirect } from 'expo-router';
import { Screen } from '../components/Screen';
import { PaywallScreen } from '../screens/PaywallScreen';
import { useSubscription } from '../SubscriptionContext';

export default function PaywallRoute() {
  const { active } = useSubscription();
  // Subscribed (or just purchased): into the app.
  if (active) return <Redirect href="/products" />;
  return (
    <Screen>
      <PaywallScreen />
    </Screen>
  );
}
