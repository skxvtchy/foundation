import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FadeIn, Pulse, Shimmer } from './Motion';

const MESSAGES = [
  'Mapping your features…',
  'Matching your undertone…',
  'Blending the shades…',
  'Adding the finishing touches…',
];
/** Seconds before the "taking longer" reassurance shows. */
const SLOW_AFTER = 45;

/**
 * A "still working" layer for an AI generation: dark scrim, a shimmer sweep, a pulsing sparkle,
 * status lines that rotate every few seconds and a progress bar that keeps creeping forward
 * (it eases towards 95% and only fills once the parent unmounts it on completion).
 * Put it inside a parent with `overflow: 'hidden'`. Its clock starts when it mounts.
 */
export function GeneratingOverlay({ title, compact = false, messages = MESSAGES }: { title?: string; compact?: boolean; messages?: string[] }) {
  const [elapsed, setElapsed] = useState(0);
  const [width, setWidth] = useState(300);

  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setElapsed((Date.now() - start) / 1000), 250);
    return () => clearInterval(timer);
  }, []);

  const message = messages[Math.floor(elapsed / 3.5) % messages.length];
  // Asymptotic: ~60% at 25s, ~86% at 50s, never past 95%.
  const progress = Math.min(0.95, 1 - Math.exp(-elapsed / 27));
  const seconds = Math.floor(elapsed);
  const slow = elapsed >= SLOW_AFTER;

  return (
    <View
      style={styles.scrim}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${title ?? 'Generating'}. ${message}`}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
    >
      <Shimmer width={width} color="rgba(255,255,255,0.12)" />
      <View style={[styles.content, compact && styles.contentCompact]}>
        <Pulse min={0.85} style={[styles.iconRing, compact && styles.iconRingCompact]}>
          <SymbolView
            name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
            size={compact ? 20 : 30}
            tintColor="#fff"
            fallback={<Text style={{ color: '#fff', fontSize: compact ? 18 : 26 }}>*</Text>}
          />
        </Pulse>
        {title && !compact && <Text style={styles.title} numberOfLines={2}>{title}</Text>}
        <FadeIn key={message} distance={6} duration={320}>
          <Text style={[styles.message, compact && styles.messageCompact]}>{message}</Text>
        </FadeIn>
        <View style={[styles.track, compact && styles.trackCompact]}>
          <View style={[styles.bar, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.meta}>{seconds}s · usually 20–60s</Text>
        {slow && (
          <FadeIn distance={6}>
            <Text style={styles.slow}>Taking longer than usual — hang tight</Text>
          </FadeIn>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(20,12,16,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  content: { alignItems: 'center', paddingHorizontal: 28, gap: 10, width: '100%' },
  contentCompact: { paddingHorizontal: 20, gap: 8 },
  iconRing: {
    width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)', marginBottom: 4,
  },
  iconRingCompact: { width: 44, height: 44, borderRadius: 22, marginBottom: 2 },
  title: { color: '#fff', fontSize: 18, fontWeight: '700', textAlign: 'center' },
  message: { color: 'rgba(255,255,255,0.92)', fontSize: 15, fontWeight: '600', textAlign: 'center' },
  messageCompact: { fontSize: 14 },
  track: {
    width: '70%', maxWidth: 260, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden', marginTop: 4,
  },
  trackCompact: { width: '60%' },
  bar: { height: '100%', borderRadius: 2, backgroundColor: '#fff' },
  meta: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '500', fontVariant: ['tabular-nums'] },
  slow: { color: 'rgba(255,255,255,0.85)', fontSize: 13, textAlign: 'center', marginTop: 2 },
});
