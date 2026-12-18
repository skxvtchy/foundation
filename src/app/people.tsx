import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '../components/Screen';
import { PeopleScreen, PeopleTab } from '../screens/PeopleScreen';

const TABS: PeopleTab[] = ['followers', 'following', 'find'];

export default function PeopleRoute() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const initialTab = TABS.find((t) => t === tab) ?? 'followers';
  return (
    <Screen>
      <PeopleScreen initialTab={initialTab} onClose={() => router.back()} />
    </Screen>
  );
}
