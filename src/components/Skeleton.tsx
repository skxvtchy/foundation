import { useEffect, useState } from 'react';
import { Animated, DimensionValue, Easing, StyleProp, View, ViewStyle } from 'react-native';
import { createStyles } from '../theme';

/** One grey placeholder block that gently pulses while content loads. */
export function Skeleton({ width = '100%', height = 14, radius = 6, style }: {
  width?: DimensionValue;
  height?: DimensionValue;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const styles = useStyles();
  const [pulse] = useState(() => new Animated.Value(0.5));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.5, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return <Animated.View style={[styles.block, { width, height, borderRadius: radius, opacity: pulse }, style]} />;
}

/** Placeholder cells shaped like ProductGrid's: picture, two lines, and the round button. */
export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  const styles = useStyles();
  return (
    <View style={styles.grid} accessibilityLabel="Loading products" accessible>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.cell, i % 2 === 0 && styles.cellLeft]}>
          {/* The photo: 90% of a square, centred, like the real product shot */}
          <View style={styles.artPad}>
            <View style={styles.art}>
              <Skeleton width="78%" height="88%" radius={12} />
            </View>
          </View>
          <View style={styles.info}>
            <View style={{ flex: 1 }}>
              <Skeleton width="92%" height={12} style={{ marginTop: 3 }} />
              <Skeleton width="64%" height={12} style={{ marginTop: 6 }} />
              <Skeleton width="42%" height={10} style={{ marginTop: 8 }} />
            </View>
            <Skeleton width={32} height={32} radius={16} />
          </View>
        </View>
      ))}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  block: { backgroundColor: colors.fill },
  // Same measurements as ProductGrid so nothing jumps when products arrive.
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: colors.line },
  cell: { width: '50%', borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 14 },
  cellLeft: { borderRightWidth: 1, borderRightColor: colors.line },
  artPad: { width: '100%', padding: 10 },
  art: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  info: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 14 },
}));
