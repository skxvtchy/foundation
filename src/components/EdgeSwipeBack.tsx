import { useMemo } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

/**
 * A thin strip on the left edge: swiping right from it calls onBack, like iOS's
 * swipe-back between pages. For in-screen steps the navigator doesn't know about.
 */
export function EdgeSwipeBack({ onBack, enabled = true }: { onBack: () => void; enabled?: boolean }) {
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_, g) => {
          if (g.dx > 70 || (g.dx > 30 && g.vx > 0.4)) onBack();
        },
      }),
    [onBack],
  );
  if (!enabled) return null;
  return <View style={styles.edge} {...pan.panHandlers} />;
}

const styles = StyleSheet.create({
  edge: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 24, zIndex: 10 },
});
