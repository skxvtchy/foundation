import { router } from 'expo-router';
import { Screen } from '../components/Screen';
import { SearchScreen } from '../screens/SearchScreen';

export default function SearchRoute() {
  return (
    <Screen>
      <SearchScreen onClose={() => router.back()} />
    </Screen>
  );
}
