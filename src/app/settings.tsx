import { deepLinkToSubscriptions } from 'expo-iap';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { Screen } from '../components/Screen';
import { iapAvailable } from '../iap';
import { isSupabaseConfigured } from '../lib/supabase';
import { useSubscription } from '../SubscriptionContext';
import { useSocial } from '../SocialContext';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useTheme } from '../theme';

export default function SettingsRoute() {
  const { colors } = useTheme();
  const { profile, setProfile } = useApp();
  const { signOut, deleteAccount } = useAuth();
  const social = useSocial();
  const { active } = useSubscription();
  if (!profile) return null;

  const confirmSignOut = () =>
    Alert.alert('Sign out?', 'Your skincare history and kit stay saved on this phone.', [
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
  const confirmDeactivate = () =>
    Alert.alert(
      'Deactivate your account?',
      'Your profile and posts will be hidden from everyone and you’ll be signed out. Sign back in any time to turn it back on. ' +
        'This doesn’t cancel a subscription: do that in Settings → Apple ID → Subscriptions.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: () =>
            social
              .deactivate()
              .then(() => signOut())
              .catch((e: Error) => Alert.alert('Couldn’t deactivate', e.message)),
        },
      ],
    );
  const manageSubscription = () =>
    deepLinkToSubscriptions({}).catch((e: Error) => Alert.alert('Couldn’t open subscriptions', e.message));

  return (
    <Screen bg={colors.bg} scrolls>
      <SettingsScreen
        profile={profile}
        onChange={setProfile}
        onClose={() => router.back()}
        onFindUndertone={() => router.push('/undertone')}
        onManageSubscription={iapAvailable ? manageSubscription : undefined}
        // Settings is a modal: close it first, so the full-screen paywall isn't stacked on top of it.
        onGetPremium={active ? undefined : () => {
          router.back();
          router.push('/paywall');
        }}
        onSignOut={confirmSignOut}
        onDeleteAccount={isSupabaseConfigured ? confirmDelete : undefined}
        onDeactivateAccount={social.me ? confirmDeactivate : undefined}
        onReportProblem={() => router.push('/report-problem')}
        onSuggest={() => router.push({ pathname: '/report-problem', params: { kind: 'suggestion' } })}
      />
    </Screen>
  );
}
