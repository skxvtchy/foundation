import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';
import { FadeIn, PressableScale, Pulse } from '../../components/Motion';
import { Screen } from '../../components/Screen';
import { recordWith } from '../../recordFlow';
import { createStyles, useTheme } from '../../theme';

/** Web fallback for the ➕ bubble: on iOS and Android it opens the camera / library choice directly. */
export default function RecordRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Screen tab>
      <View style={styles.wrap}>
        <FadeIn style={styles.hero}>
          <Pulse style={styles.heroIcon}>
            <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={34} tintColor={colors.rose} fallback={null} />
          </Pulse>
          <Text style={styles.title}>Record today</Text>
          <Text style={styles.sub}>Add a photo, log what you used, then post it.</Text>
        </FadeIn>
        <FadeIn delay={80}>
          <PressableScale style={styles.btn} onPress={() => recordWith('camera')} accessibilityRole="button">
            <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={18} tintColor="#fff" fallback={null} />
            <Text style={styles.btnText}>Take photo</Text>
          </PressableScale>
        </FadeIn>
        <FadeIn delay={130}>
          <PressableScale style={[styles.btn, styles.btnAlt]} onPress={() => recordWith('library')} accessibilityRole="button">
            <SymbolView name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} size={18} tintColor={colors.ink} fallback={null} />
            <Text style={[styles.btnText, { color: colors.ink }]}>Upload photo</Text>
          </PressableScale>
        </FadeIn>
      </View>
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { flex: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 32, gap: 12 },
  hero: { alignItems: 'center', marginBottom: 12 },
  heroIcon: {
    width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.roseSoft, marginBottom: 18,
  },
  title: { fontSize: 26, fontWeight: '600', color: colors.ink, letterSpacing: -0.4 },
  sub: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 6, lineHeight: 21 },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: colors.rose, borderRadius: 999, paddingVertical: 16,
  },
  btnAlt: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
}));
