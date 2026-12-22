import { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createStyles } from '../theme';
import { Skeleton } from './Skeleton';

type Counts = { followers: number; following: number };

/** Following and Followers, small labels over bold numbers, with buttons (`children`) on the right. Tappable when `onOpen` is given. */
export function FollowCounts({ counts, onOpen, children }: { counts: Counts | null; onOpen?: (tab: keyof Counts) => void; children?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {(['following', 'followers'] as const).map((k) => {
        const n = counts?.[k];
        const label = k === 'following' ? 'Following' : 'Followers';
        return (
          <Pressable
            key={k}
            style={({ pressed }) => pressed && { opacity: 0.6 }}
            onPress={onOpen ? () => onOpen(k) : undefined}
            disabled={!onOpen}
            hitSlop={8}
            accessibilityRole={onOpen ? 'button' : undefined}
            accessibilityLabel={n === undefined ? label : `${n} ${label}`}
          >
            <Text style={styles.label}>{label}</Text>
            {n === undefined ? <Skeleton width={26} height={20} radius={6} style={{ marginTop: 4 }} /> : <Text style={styles.num}>{short(n)}</Text>}
          </Pressable>
        );
      })}
      <View style={styles.actions}>{children}</View>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 28, paddingHorizontal: 20, marginTop: 18 },
  label: { fontSize: 13, color: colors.muted },
  num: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3, color: colors.ink, fontVariant: ['tabular-nums'] },
  actions: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
}));
