import { router, useLocalSearchParams } from 'expo-router';
import { cleanUsername } from '../../components/Avatar';
import { Screen } from '../../components/Screen';
import { UserProfileScreen } from '../../screens/UserProfileScreen';

export default function UserRoute() {
  const { username } = useLocalSearchParams<{ username: string }>();
  return (
    <Screen scrolls>
      <UserProfileScreen username={cleanUsername(username ?? '')} onBack={() => router.back()} />
    </Screen>
  );
}
