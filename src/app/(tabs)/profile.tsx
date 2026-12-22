import { router } from 'expo-router';
import { useApp } from '../../AppDataContext';
import { Screen } from '../../components/Screen';
import { ProfileScreen } from '../../screens/ProfileScreen';

/** Your profile: the last tab, also opened from your avatar on Home. */
export default function ProfileRoute() {
  const { profile, entries, ratings } = useApp();
  if (!profile) return null;
  return (
    <Screen tab>
      <ProfileScreen
        profile={profile}
        entries={entries}
        ratings={ratings}
        onEdit={() => router.push('/settings')}
        onEditProfile={() => router.push('/edit-profile')}
        onOpenEntry={(e) => router.push({ pathname: '/entry', params: { id: e.id } })}
        onOpenPeople={(tab) => router.push({ pathname: '/people', params: { tab } })}
      />
    </Screen>
  );
}
