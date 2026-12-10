import { router } from 'expo-router';
import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { ProfileScreen } from '../../screens/ProfileScreen';

export default function ProfileRoute() {
  const { profile, entries, ratings } = useApp();
  if (!profile) return null;
  return (
    <Screen tab>
      <ProfileScreen
        profile={profile}
        entries={entries}
        ratings={ratings}
        onEdit={() => router.push('/onboarding')}
        onUndertone={() => router.push('/undertone')}
        onOpenEntry={(e) => router.push({ pathname: '/entry', params: { id: e.id } })}
        onOpenDiary={() => router.navigate('/journal')}
      />
    </Screen>
  );
}
