import { router } from 'expo-router';
import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { HomeScreen } from '../../screens/HomeScreen';
import { useSubscription } from '../../SubscriptionContext';

export default function ExploreRoute() {
  const { profile, entries, customProducts, opened } = useApp();
  const { active } = useSubscription();
  if (!profile) return null;
  return (
    <Screen tab scrolls>
      <HomeScreen
        entries={entries}
        customProducts={customProducts}
        // Expiry alerts are Premium.
        opened={active ? opened : {}}
        onOpen={(name) =>
          name === 'myproducts'
            ? router.navigate({ pathname: '/products', params: { view: 'using' } })
            : router.navigate('/tryon')
        }
        onNewEntry={() => router.push('/entry')}
        onFindPeople={() => router.push({ pathname: '/people', params: { tab: 'find' } })}
        onSearch={() => router.push('/search')}
      />
    </Screen>
  );
}
