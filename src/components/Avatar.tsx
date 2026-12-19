import { Text, View } from 'react-native';
import { Image } from './CachedImage';
import { createStyles, useTheme } from '../theme';

/** Profile picture, or the first letter of the name on a coloured circle. */
export function Avatar({ uri, name, color, size = 44 }: { uri?: string | null; name: string; color?: string; size?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[shape, styles.img]} accessibilityIgnoresInvertColors />;
  return (
    <View style={[shape, styles.circle, { backgroundColor: color ?? colors.rose }]}>
      <Text style={[styles.letter, { fontSize: size * 0.4 }]}>{name.replace(/^@/, '')[0]?.toUpperCase() ?? '?'}</Text>
    </View>
  );
}

/** Usernames: 3–24 lowercase letters, numbers, dots or underscores. */
export const USERNAME_RE = /^[a-z0-9._]{3,24}$/;
export const cleanUsername = (s: string) => s.trim().toLowerCase().replace(/^@/, '').replace(/[^a-z0-9._]/g, '');

const useStyles = createStyles((colors) => ({
  img: { backgroundColor: colors.line },
  circle: { alignItems: 'center', justifyContent: 'center' },
  letter: { color: '#fff', fontWeight: '600' },
}));
