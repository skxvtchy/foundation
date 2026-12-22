import { router } from 'expo-router';
import { Share, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { referralCodeFor } from '../referral';
import { createStyles } from '../theme';
import { PressableScale } from './Motion';

/** Edit profile and Share profile, side by side across your own profile. */
export function ProfileButtons({ username }: { username: string }) {
  const email = useApp().profile?.email;
  const styles = useStyles();
  // Profiles have no web page, so this shares your name to search for (and your invite code).
  const share = () =>
    Share.share({
      message: `Find me on Baddies 💄 I’m @${username}.${email ? ` Use my invite code ${referralCodeFor(email)} when you sign up.` : ''}`,
    }).catch(() => {});
  return (
    <View style={styles.row}>
      <PressableScale style={styles.btn} onPress={() => router.push('/edit-profile')} accessibilityRole="button">
        <Text style={styles.text}>Edit profile</Text>
      </PressableScale>
      <PressableScale style={styles.btn} onPress={share} accessibilityRole="button">
        <Text style={styles.text}>Share profile</Text>
      </PressableScale>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  row: { flexDirection: 'row', gap: 10, marginHorizontal: 20, marginTop: 18 },
  btn: { flex: 1, alignItems: 'center', borderRadius: 999, borderWidth: 1.5, borderColor: colors.rose, paddingVertical: 11 },
  text: { fontSize: 15, fontWeight: '600', color: colors.rose },
}));
