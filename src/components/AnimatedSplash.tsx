import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text } from 'react-native';
import { scriptFont, createStyles } from '../theme';

/** Same pink as the native splash in app.json, in light and dark mode, so there is no colour jump. */
const SPLASH_PINK = '#E5508A';

/**
 * Picks up where the native splash (same pink background) leaves off:
 * the wordmark pops in, holds, then the whole overlay fades away.
 */
export function AnimatedSplash({ onDone }: { onDone: () => void }) {
  const styles = useStyles();
  const [logo] = useState(() => new Animated.Value(0));
  const [tagline] = useState(() => new Animated.Value(0));
  const [overlay] = useState(() => new Animated.Value(1));

  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
    Animated.sequence([
      Animated.spring(logo, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
      Animated.timing(tagline, { toValue: 1, duration: 280, useNativeDriver: true }),
      Animated.delay(500),
      Animated.timing(overlay, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start(() => onDone());
  }, [logo, tagline, overlay, onDone]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: overlay }]} pointerEvents="none">
      <Animated.Text
        style={[
          styles.logo,
          { opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }] },
        ]}
      >
        Baddies
      </Animated.Text>
      <Animated.View style={{ opacity: tagline, transform: [{ translateY: tagline.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
        <Text style={styles.tagline}>find your look</Text>
      </Animated.View>
    </Animated.View>
  );
}

const useStyles = createStyles(() => ({
  root: { backgroundColor: SPLASH_PINK, alignItems: 'center', justifyContent: 'center' },
  logo: { fontFamily: scriptFont, fontSize: 64, lineHeight: 110, color: '#fff' },
  tagline: { color: '#fff', opacity: 0.85, fontSize: 15, fontWeight: '600', letterSpacing: 3, textTransform: 'uppercase' },
}));
