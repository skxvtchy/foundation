import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';
import { createStyles, useTheme } from '../theme';
import { FadeIn } from './Motion';

/** No posts yet: a fan of blank photo cards, tilted like the ones on the welcome screen. */
export function NoPosts() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <FadeIn style={styles.wrap}>
      <View style={styles.fan}>
        <View style={[styles.card, styles.side, { left: 0, transform: [{ rotate: '-11deg' }] }]} />
        <View style={[styles.card, styles.side, { right: 0, transform: [{ rotate: '11deg' }] }]} />
        <View style={[styles.card, styles.front]}>
          <SymbolView name={{ ios: 'photo.fill', android: 'image', web: 'image' }} size={34} tintColor={colors.rose} fallback={null} />
          <View style={styles.lines}>
            <View style={styles.dot} />
            <View style={styles.line} />
          </View>
        </View>
      </View>
      <Text style={styles.title}>No posts yet</Text>
    </FadeIn>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { alignItems: 'center', gap: 26 },
  fan: { width: 208, height: 140 },
  card: { position: 'absolute', borderRadius: 20, borderCurve: 'continuous', borderWidth: 3, borderColor: colors.bg },
  side: { top: 18, width: 88, height: 112, backgroundColor: colors.roseSoft },
  front: {
    left: 50, top: 0, width: 108, height: 138, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.roseSoft,
    shadowColor: colors.rose, shadowOpacity: 0.16, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 4,
  },
  // A tiny name row under the picture, as on a real post.
  lines: { position: 'absolute', left: 14, right: 14, bottom: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.roseSoft },
  line: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.fill },
  title: { fontSize: 20, fontWeight: '600', letterSpacing: -0.3, color: colors.ink },
}));
