import { Alert, Pressable, StyleSheet, Text } from 'react-native';
import { reportFlow } from '../reportFlow';
import { colors } from '../theme';
import { PostMenuProps } from './PostMenu.types';

/** Android and web: the same options in a system alert. iOS uses the native menu (PostMenu.ios.tsx). */
export function PostMenu({ username, saved, onView, onTry, onToggleSave, onReport }: PostMenuProps) {
  const open = () =>
    Alert.alert(`@${username}`, undefined, [
      { text: 'View profile', onPress: onView },
      { text: 'Try this look', onPress: onTry },
      { text: saved ? 'Remove from saved' : 'Save', onPress: onToggleSave },
      ...(onReport ? [{ text: 'Report', style: 'destructive' as const, onPress: () => reportFlow(username, onReport, 'post') }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  return (
    <Pressable onPress={open} hitSlop={10} style={styles.btn} accessibilityRole="button" accessibilityLabel="More options">
      <Text style={styles.dots}>•••</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { paddingHorizontal: 4, paddingVertical: 6 },
  dots: { fontSize: 15, fontWeight: '900', color: colors.muted, letterSpacing: 1.5 },
});
