import { router } from 'expo-router';
import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { HomeScreen } from '../../screens/HomeScreen';

export default function HomeRoute() {
  const { profile, entries, customProducts, opened } = useApp();
  if (!profile) return null;
  return (
    <Screen tab>
      <HomeScreen
        entries={entries}
        customProducts={customProducts}
        opened={opened}
        onOpen={(name) =>
          name === 'myproducts'
            ? router.navigate({ pathname: '/products', params: { view: 'tried' } })
            : router.navigate('/tryon')
        }
        onNewEntry={() => router.push('/entry')}
        onFindPeople={() => router.push({ pathname: '/people', params: { tab: 'find' } })}
        onSearch={() => router.push('/search')}
      />
    </Screen>
  );
}
