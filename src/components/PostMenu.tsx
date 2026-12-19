import { SymbolView } from 'expo-symbols';
import { Alert, Pressable, Text } from 'react-native';
import { reportFlow } from '../reportFlow';
import { createStyles, useTheme } from '../theme';
import { PostMenuProps } from './PostMenu.types';

/** Android and web: the same options in a system alert. iOS uses the native menu (PostMenu.ios.tsx). */
export function PostMenu({ username, saved, onView, onTry, onToggleSave, onReport, onBlock, tint }: PostMenuProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const open = () =>
    Alert.alert(`@${username}`, undefined, [
      { text: 'View profile', onPress: onView },
      { text: 'Try this look', onPress: onTry },
      { text: saved ? 'Remove from saved' : 'Save', onPress: onToggleSave },
      ...(onReport ? [{ text: 'Report', style: 'destructive' as const, onPress: () => reportFlow(username, onReport, 'post') }] : []),
      ...(onBlock ? [{ text: `Block @${username}`, style: 'destructive' as const, onPress: onBlock }] : []),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  return (
    <Pressable onPress={open} hitSlop={10} style={styles.btn} accessibilityRole="button" accessibilityLabel="More options">
      <SymbolView name={{ ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' }} size={20} tintColor={tint ?? colors.muted} fallback={<Text style={styles.dots}>•••</Text>} />
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  btn: { padding: 6 },
  dots: { fontSize: 15, fontWeight: '600', color: colors.muted, letterSpacing: 1.5 },
}));
