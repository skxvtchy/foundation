import { SymbolView } from 'expo-symbols';
import { View } from 'react-native';
import { useTheme } from '../theme';

const FULL = { ios: 'star.fill', android: 'star', web: 'star' } as const;
const HALF = { ios: 'star.leadinghalf.filled', android: 'star_half', web: 'star_half' } as const;
const EMPTY = { ios: 'star', android: 'star_outline', web: 'star_outline' } as const;

/** Five stars showing `value` (0–5, to the nearest half). Display only. */
export function Stars({ value, size = 13, color }: { value: number; size?: number; color?: string }) {
  const { colors } = useTheme();
  const tint = color ?? '#F5A524';
  const v = Math.round(value * 2) / 2;
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.15 }} accessible accessibilityLabel={`${v} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <SymbolView
          key={n}
          name={v >= n ? FULL : v >= n - 0.5 ? HALF : EMPTY}
          size={size}
          tintColor={v >= n - 0.5 ? tint : colors.control}
        />
      ))}
    </View>
  );
}
