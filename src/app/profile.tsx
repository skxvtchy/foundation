import { router } from 'expo-router';
import { useApp } from '../AppDataContext';
import { Screen } from '../components/Screen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { useTheme } from '../theme';

/** Your profile, opened from your avatar on Home. */
export default function ProfileRoute() {
  const { colors } = useTheme();
  const { profile, entries, ratings } = useApp();
  if (!profile) return null;
  return (
    <Screen bg={colors.grouped} scrolls>
      <ProfileScreen
        profile={profile}
        entries={entries}
        ratings={ratings}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        onEdit={() => router.push('/settings')}
        onEditProfile={() => router.push('/edit-profile')}
        onUndertone={() => router.push('/undertone')}
        onOpenEntry={(e) => router.push({ pathname: '/entry', params: { id: e.id } })}
        onOpenDiary={() => router.push('/history')}
        onOpenPeople={(tab) => router.push({ pathname: '/people', params: { tab } })}
      />
    </Screen>
  );
}
