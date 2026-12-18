import { Alert, Pressable, StyleSheet, Text } from 'react-native';
import { useSocial } from '../SocialContext';
import { colors } from '../theme';

/** Follow / Following toggle. Hidden for yourself and when you're not signed in. */
export function FollowButton({ profileId, compact }: { profileId?: string; compact?: boolean }) {
  const { me, isFollowing, toggleFollow } = useSocial();
  if (!me || !profileId || profileId === me.id) return null;
  const on = isFollowing(profileId);
  return (
    <Pressable
      onPress={() => toggleFollow(profileId).catch((e: Error) => Alert.alert('Something went wrong', e.message))}
      style={({ pressed }) => [styles.btn, compact && styles.compact, on ? styles.on : styles.off, pressed && styles.pressed]}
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

const styles = StyleSheet.create({
  btn: { borderRadius: 999, paddingHorizontal: 18, paddingVertical: 8, minWidth: 96, alignItems: 'center' },
  compact: { paddingHorizontal: 12, paddingVertical: 5, minWidth: 0 },
  off: { backgroundColor: colors.rose },
  on: { backgroundColor: '#F3EDEF' },
  pressed: { opacity: 0.8 },
  text: { fontWeight: '700', fontSize: 14 },
  compactText: { fontSize: 13 },
  offText: { color: '#fff' },
  onText: { color: colors.ink },
});
