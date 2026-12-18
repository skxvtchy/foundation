import { router } from 'expo-router';
import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { ProfileScreen } from '../../screens/ProfileScreen';
import { useTheme } from '../../theme';

export default function YouRoute() {
  const { colors } = useTheme();
  const { profile, entries, ratings } = useApp();
  if (!profile) return null;
  return (
    <Screen tab bg={colors.grouped}>
      <ProfileScreen
        profile={profile}
        entries={entries}
        ratings={ratings}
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
