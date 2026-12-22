import { Pressable, StyleSheet, Text, View } from 'react-native';
import { createStyles } from '../theme';
import { cardRadius } from './ProfileCards';
import { Skeleton } from './Skeleton';

type Counts = { followers: number; following: number };

/** Followers and Following side by side in one card, big numbers over small labels. Tappable when `onOpen` is given. */
export function FollowCounts({ counts, onOpen }: { counts: Counts | null; onOpen?: (tab: keyof Counts) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      {(['followers', 'following'] as const).map((k, i) => {
        const n = counts?.[k];
        const label = k === 'following' ? 'Following' : n === 1 ? 'Follower' : 'Followers';
        return (
          <Pressable
            key={k}
            style={({ pressed }) => [styles.half, i > 0 && styles.divider, pressed && styles.pressed]}
            onPress={onOpen ? () => onOpen(k) : undefined}
            disabled={!onOpen}
            accessibilityRole={onOpen ? 'button' : undefined}
            accessibilityLabel={n === undefined ? label : `${n} ${label}`}
          >
            {n === undefined ? <Skeleton width={34} height={22} radius={7} style={{ marginVertical: 3 }} /> : <Text style={styles.num}>{short(n)}</Text>}
            <Text style={styles.label}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 950, 1.2K, 34K, 1.5M */
function short(n: number) {
  if (n < 1000) return String(n);
  const [v, unit] = n < 999_500 ? [n / 1000, 'K'] : [n / 1_000_000, 'M'];
  return `${v < 10 ? Math.floor(v * 10) / 10 : Math.floor(v)}${unit}`;
}

const useStyles = createStyles((colors) => ({
  card: {
    flexDirection: 'row', marginHorizontal: 16, marginTop: 18, backgroundColor: colors.card, borderRadius: cardRadius,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, overflow: 'hidden',
  },
  half: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  divider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.separator },
  pressed: { backgroundColor: colors.roseSoft },
  num: { fontSize: 24, lineHeight: 28, fontWeight: '600', letterSpacing: -0.5, color: colors.ink, fontVariant: ['tabular-nums'] },
  label: { fontSize: 13, color: colors.muted, marginTop: 3 },
}));
