import { ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, PressableProps, StyleProp, ViewStyle } from 'react-native';

const native = Platform.OS !== 'web';

/** Fades and slides its children up into place when it mounts. Stagger lists with `delay`. */
export function FadeIn({
  children, delay = 0, distance = 12, duration = 420, style,
}: { children: ReactNode; delay?: number; distance?: number; duration?: number; style?: StyleProp<ViewStyle> }) {
  const t = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [t, delay, duration]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <Animated.View style={[style, { opacity: t, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

type ScaleProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; children: ReactNode };

/** A Pressable that springs down a little while pressed. */
export function PressableScale({ style, scaleTo = 0.96, children, onPressIn, onPressOut, ...rest }: ScaleProps) {
  const s = useState(() => new Animated.Value(1))[0];
  const to = (v: number) => Animated.spring(s, { toValue: v, speed: 40, bounciness: 6, useNativeDriver: native }).start();
  return (
    <Pressable
      {...rest}
      onPressIn={(e) => {
        to(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[style, { transform: [{ scale: s }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

/** Gently pulses (scale + opacity) forever while mounted: for "working on it" states and hero icons. */
export function Pulse({ children, style, min = 0.92 }: { children: ReactNode; style?: StyleProp<ViewStyle>; min?: number }) {
  const t = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(t, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [t]);
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [min, 1] });
  const opacity = t.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] });
  return <Animated.View style={[style, { opacity, transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** A light sweep that moves across its parent forever: put it absolutely over a placeholder for a shimmer. */
export function Shimmer({ width = 300, color = 'rgba(255,255,255,0.35)' }: { width?: number; color?: string }) {
  const t = useState(() => new Animated.Value(0))[0];
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [t]);
  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [-width, width] });
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute', top: 0, bottom: 0, width: width * 0.6, backgroundColor: color,
        transform: [{ translateX }, { skewX: '-20deg' }],
      }}
    />
  );
}
