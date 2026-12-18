import { deepLinkToSubscriptions } from 'expo-iap';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { useApp } from '../../AppDataContext';
import { useAuth } from '../../AuthContext';
import { iapAvailable } from '../../iap';
import { isSupabaseConfigured } from '../../lib/supabase';
import { Screen } from '../../components/Screen';
import { ProfileScreen } from '../../screens/ProfileScreen';
import { colors } from '../../theme';

export default function ProfileRoute() {
  const { profile, entries, ratings } = useApp();
  const { signOut, deleteAccount } = useAuth();
  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your diary and kit stay saved on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: () => signOut().catch((e: Error) => Alert.alert('Couldn’t sign out', e.message)),
      },
    ]);
  const confirmDelete = () =>
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your account and everything saved with it. It can’t be undone. ' +
        'If you subscribe, cancel in Settings → Apple ID → Subscriptions too: deleting the account doesn’t stop App Store billing.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteAccount().catch((e: Error) => Alert.alert('Couldn’t delete account', e.message)),
        },
      ],
    );
  const manageSubscription = () =>
    deepLinkToSubscriptions({}).catch((e: Error) => Alert.alert('Couldn’t open subscriptions', e.message));
  if (!profile) return null;
  return (
    <Screen tab bg={colors.grouped}>
      <ProfileScreen
        profile={profile}
        entries={entries}
        ratings={ratings}
        onEdit={() => router.push('/onboarding')}
        onUndertone={() => router.push('/undertone')}
        onOpenEntry={(e) => router.push({ pathname: '/entry', params: { id: e.id } })}
        onOpenDiary={() => router.navigate('/journal')}
        onSignOut={isSupabaseConfigured ? confirmSignOut : undefined}
        onManageSubscription={iapAvailable ? manageSubscription : undefined}
        onDeleteAccount={isSupabaseConfigured ? confirmDelete : undefined}
      />
    </Screen>
  );
}
