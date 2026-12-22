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

/** Placeholder rows of people: avatar, two lines and a Follow button. */
export function PeopleSkeleton({ count = 8, inset = 16 }: { count?: number; inset?: number }) {
  const styles = useStyles();
  return (
    <View accessibilityLabel="Loading people" accessible style={{ paddingHorizontal: inset }}>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={styles.person}>
          <Skeleton width={44} height={44} radius={22} />
          <View style={{ flex: 1, gap: 8 }}>
            <Skeleton width={i % 2 ? '46%' : '60%'} height={14} />
            <Skeleton width="34%" height={12} />
          </View>
          <Skeleton width={84} height={34} radius={17} />
        </View>
      ))}
    </View>
  );
}

/** Placeholder comments: a small avatar and a line or two of text. */
export function CommentsSkeleton({ count = 4 }: { count?: number }) {
  const styles = useStyles();
  return (
    <View accessibilityLabel="Loading comments" accessible>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.person, { alignItems: 'flex-start' }]}>
          <Skeleton width={34} height={34} radius={17} />
          <View style={{ flex: 1, gap: 8, paddingTop: 3 }}>
            <Skeleton width={i % 2 ? '88%' : '66%'} height={13} />
            <Skeleton width="28%" height={11} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Placeholder posts in two uneven columns, like Explore. */
export function FeedSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.feed} accessibilityLabel="Loading posts" accessible>
      {[[4 / 5, 3 / 4], [1, 2 / 3]].map((col, c) => (
        <View key={c} style={{ flex: 1, gap: 18 }}>
          {col.map((aspect) => (
            <View key={aspect} style={{ gap: 8 }}>
              <Skeleton height="auto" radius={18} style={{ aspectRatio: aspect }} />
              <Skeleton width="56%" height={12} />
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

/** Placeholder photos in a grid, like your saved looks and scans. */
export function PhotosSkeleton({ count = 4, columns = 2 }: { count?: number; columns?: 2 | 3 }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }} accessibilityLabel="Loading photos" accessible>
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={{ width: `${100 / columns}%`, padding: 4, marginBottom: 8, gap: 8 }}>
          <Skeleton height="auto" radius={18} style={{ aspectRatio: 3 / 4 }} />
          <Skeleton width="60%" height={12} />
        </View>
      ))}
    </View>
  );
}

/** Placeholder for a scan page: the photo, its title and a few lines. */
export function ScanSkeleton({ aspect }: { aspect: number }) {
  return (
    <View style={{ paddingHorizontal: 20, paddingTop: 16 }} accessibilityLabel="Loading" accessible>
      <Skeleton height="auto" radius={28} style={{ aspectRatio: aspect }} />
      <Skeleton width="36%" height={13} style={{ marginTop: 26 }} />
      <Skeleton width="62%" height={30} radius={8} style={{ marginTop: 10 }} />
      <Skeleton height={14} style={{ marginTop: 16 }} />
      <Skeleton width="78%" height={14} style={{ marginTop: 9 }} />
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  block: { backgroundColor: colors.fill },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  feed: { flexDirection: 'row', gap: 8, marginTop: 14, marginHorizontal: -12 },
  // Same measurements as ProductGrid so nothing jumps when products arrive.
  grid: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderTopColor: colors.line },
  cell: { width: '50%', borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 14 },
  cellLeft: { borderRightWidth: 1, borderRightColor: colors.line },
  artPad: { width: '100%', padding: 10 },
  art: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  info: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 14 },
}));
