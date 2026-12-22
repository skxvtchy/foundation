import { Alert, Pressable, Text } from 'react-native';
import { useSocial } from '../SocialContext';
import { createStyles } from '../theme';

/**
 * Follow / Following toggle. Hidden for yourself, and (unless `always`) when you're not signed in
 * or the account can't be found yet. With `always` it still shows and explains why it can't follow.
 */
export function FollowButton({ profileId, compact, always, wide, tall }: { profileId?: string; compact?: boolean; always?: boolean; wide?: boolean; tall?: boolean }) {
  const styles = useStyles();
  const { me, isFollowing, toggleFollow } = useSocial();
  if (me && profileId === me.id) return null;
  const ready = !!me && !!profileId;
  if (!ready && !always) return null;
  const on = ready && isFollowing(profileId!);
  const press = () => {
    if (!me) return Alert.alert('Sign in to follow', 'Create an account or sign in to follow people.');
    if (!profileId) return Alert.alert('Not available yet', 'This account isn’t on Baddies yet.');
    toggleFollow(profileId).catch((e: Error) => Alert.alert('Something went wrong', e.message));
  };
  return (
    <Pressable
      onPress={press}
      style={({ pressed }) => [styles.btn, compact && styles.compact, wide && styles.wide, tall && styles.tall, on ? styles.on : styles.off, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      hitSlop={6}
    >
      <Text style={[styles.text, compact && styles.compactText, on ? styles.onText : styles.offText]}>
        {on ? 'Following' : 'Follow'}
      </Text>
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  btn: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8, minWidth: 96, alignItems: 'center' },
  compact: { paddingHorizontal: 12, paddingVertical: 5, minWidth: 0 },
  wide: { alignSelf: 'stretch', paddingVertical: 7 },
  tall: { paddingVertical: 12 },
  off: { backgroundColor: colors.rose },
  on: { backgroundColor: colors.fill },
  pressed: { opacity: 0.8 },
  text: { fontWeight: '700', fontSize: 14 },
  compactText: { fontSize: 13 },
  offText: { color: '#fff' },
  onText: { color: colors.ink },
}));
