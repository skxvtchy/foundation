import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Text, View } from 'react-native';
import { RoutineTime, currentRoutine, useRoutine } from '../routine';
import { createStyles, radius, useTheme } from '../theme';
import { FadeIn, PressableScale } from './Motion';

const TITLE: Record<RoutineTime, string> = { morning: 'Morning routine', night: 'Night routine' };

/** Home's routine card: how far through today's routine you are; tap it to tick off the steps. */
export function RoutineCard() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { progress } = useRoutine();
  const time = currentRoutine();
  const p = progress(time);
  const finished = p.done === p.total;

  return (
    <FadeIn style={styles.wrap}>
      <PressableScale
        style={styles.hero}
        scaleTo={0.98}
        onPress={() => router.push({ pathname: '/routine', params: { time } })}
        accessibilityRole="button"
        accessibilityLabel={`${TITLE[time]}, ${p.done} of ${p.total} done`}
      >
        <SymbolView
          name={time === 'morning' ? { ios: 'sun.max', android: 'light_mode', web: 'light_mode' } : { ios: 'moon.stars', android: 'dark_mode', web: 'dark_mode' }}
          size={96}
          tintColor="rgba(255,255,255,0.18)"
          style={styles.heroArt}
        />
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>{TITLE[time]}</Text>
          <Text style={styles.heroSub}>
            {finished ? 'All done for now. Nice.' : `${p.done} of ${p.total} done · about ${p.minutesLeft} min`}
          </Text>
        </View>
        <View style={styles.go}>
          <SymbolView name={{ ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' }} size={16} tintColor={colors.ink} />
        </View>
      </PressableScale>

    </FadeIn>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { marginBottom: 12 },
  hero: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 12, backgroundColor: colors.rose, borderRadius: radius + 4,
    borderCurve: 'continuous', padding: 18, minHeight: 150, overflow: 'hidden',
  },
  heroArt: { position: 'absolute', right: -10, top: -14, width: 96, height: 96 },
  heroTitle: { color: '#fff', fontSize: 20, fontWeight: '500' },
  heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 13, marginTop: 3 },
  go: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  tick: {
    position: 'absolute', top: 6, right: 6, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.rose,
    alignItems: 'center', justifyContent: 'center',
  },
}));
