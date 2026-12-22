import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { createStyles, useTheme } from '../theme';
import { tap } from '../haptics';

// Real Liquid Glass needs iOS 26; isGlassEffectAPIAvailable guards early betas that lack the API.
const liquidGlass = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

type Props = {
  icon: SymbolViewProps['name'];
  onPress: () => void;
  accessibilityLabel: string;
  size?: number;
  /** Icon color; defaults to ink. */
  tint?: string;
  /** Adds an edge and a soft shadow, for plain white pages where glass alone can't be seen. */
  raised?: boolean;
};

/** Round icon button: native Liquid Glass on iOS 26, a frosted translucent disc elsewhere. */
export function GlassIconButton({ icon, onPress, accessibilityLabel, size = 44, tint, raised }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  const glyph = <SymbolView name={icon} size={Math.round(size * 0.48)} tintColor={tint ?? colors.ink} weight="medium" />;
  return (
    <Pressable
      onPress={() => {
        tap('light');
        onPress();
      }}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      // Glass reacts to touch itself; Apple advises against fading glass, so only the fallback scales.
      style={({ pressed }) => [raised && liquidGlass && [shape, styles.raised], !liquidGlass && pressed ? styles.pressed : null]}
    >
      {liquidGlass ? (
        <GlassView isInteractive glassEffectStyle="regular" style={[styles.center, shape]}>
          {glyph}
        </GlassView>
      ) : (
        <View style={[styles.center, styles.frosted, shape]}>{glyph}</View>
      )}
    </Pressable>
  );
}

/**
 * The same round glass shell as GlassIconButton, around any content: for controls that bring their
 * own touch handling, like the native ••• menu, so they match the glass buttons beside them.
 */
export function GlassCircle({ children, size = 44 }: { children: React.ReactNode; size?: number }) {
  const styles = useStyles();
  const shape = { width: size, height: size, borderRadius: size / 2 };
  return liquidGlass ? (
    <GlassView glassEffectStyle="regular" style={[styles.center, shape]}>
      {children}
    </GlassView>
  ) : (
    <View style={[styles.center, styles.frosted, shape]}>{children}</View>
  );
}

const useStyles = createStyles((colors) => ({
  center: { alignItems: 'center', justifyContent: 'center' },
  frosted: {
    backgroundColor: colors.glass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.glassBorder,
    boxShadow: '0 6px 18px rgba(43,30,36,0.10), inset 0 1px 1px rgba(255,255,255,0.95)',
  },
  raised: {
    backgroundColor: colors.glass,
    boxShadow: '0 4px 16px rgba(43,30,36,0.14), 0 0 0 1px rgba(43,30,36,0.07), inset 0 1px 1px rgba(255,255,255,0.95)',
  },
  pressed: { transform: [{ scale: 0.94 }] },
}));
