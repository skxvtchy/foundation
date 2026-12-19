import { ReactNode, useEffect, useState } from 'react';
import { Animated, Easing, Platform, Pressable, PressableProps, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { tap } from '../haptics';
import { useTheme } from '../theme';

const native = Platform.OS !== 'web';

/** Fades and slides its children up into place when it mounts. Stagger lists with `delay`. */
export function FadeIn({
  children, delay = 0, distance = 12, duration = 420, style, animate = true,
}: {
  children: ReactNode; delay?: number; distance?: number; duration?: number; style?: StyleProp<ViewStyle>;
  /** False shows the children in place straight away: for screens whose text box opens the keyboard. */
  animate?: boolean;
}) {
  const t = useState(() => new Animated.Value(animate ? 0 : 1))[0];
  const [done, setDone] = useState(!animate);
  useEffect(() => {
    if (!animate) return;
    const anim = Animated.timing(t, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: native });
    anim.start(({ finished }) => finished && setDone(true));
    return () => anim.stop();
  }, [t, delay, duration, animate]);
  const translateY = t.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  // Once in place, drop the animated props: re-renders (typing, the keyboard opening) could otherwise
  // re-apply the stale starting opacity of 0 on the native side and make the whole screen vanish.
  return (
    <Animated.View style={done ? style : [style, { opacity: t, transform: [{ translateY }] }]}>{children}</Animated.View>
  );
}

type ScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  children: ReactNode;
  /** Tap feedback. By default filled (primary) buttons get a medium tap and the rest a light one. */
  haptic?: 'light' | 'medium' | false;
};

/** A Pressable that springs down a little while pressed. */
export function PressableScale({ style, scaleTo = 0.96, children, onPressIn, onPressOut, onPress, haptic, ...rest }: ScaleProps) {
  const { colors } = useTheme();
  const s = useState(() => new Animated.Value(1))[0];
  const to = (v: number) => Animated.spring(s, { toValue: v, speed: 40, bounciness: 6, useNativeDriver: native }).start();
  // The Pressable is the one laid out in its parent, so it takes the sizing and outer spacing;
  // the inner view keeps the look and fills it.
  const { flex, flexGrow, flexShrink, flexBasis, width, alignSelf, margin, marginHorizontal, marginVertical, marginTop, marginBottom, marginLeft, marginRight, ...look } =
    StyleSheet.flatten(style) ?? {};
  const outer = { flex, flexGrow, flexShrink, flexBasis, width, alignSelf, margin, marginHorizontal, marginVertical, marginTop, marginBottom, marginLeft, marginRight };
  const fills = flex != null || flexGrow != null;
  // The screen's main action (a solid rose or dark button) gets a firmer tap.
  const primary = look.backgroundColor === colors.rose || look.backgroundColor === colors.inverse || look.backgroundColor === colors.ink;
  const feel = haptic ?? (primary ? 'medium' : 'light');
  return (
    <Pressable
      {...rest}
      style={outer}
      onPress={
        onPress
          ? (e) => {
              if (feel) tap(feel);
              onPress(e);
            }
          : undefined
      }
      onPressIn={(e) => {
        to(scaleTo);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        to(1);
        onPressOut?.(e);
      }}
    >
      <Animated.View style={[look, fills && { flexGrow: 1 }, { transform: [{ scale: s }] }]}>{children}</Animated.View>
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
