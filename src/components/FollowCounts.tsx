import { Pressable, Text, View } from 'react-native';
import { createStyles } from '../theme';
import { Skeleton } from './Skeleton';

export type ProfileCounts = { posts: number; followers: number; following: number };

const LABEL: Record<keyof ProfileCounts, [one: string, many: string]> = {
  posts: ['Post', 'Posts'],
  followers: ['Follower', 'Followers'],
  following: ['Following', 'Following'],
};

/** Posts, Followers and Following in a row, bold numbers over small labels, for beside the profile photo. Tappable with `onOpen`. */
export function FollowCounts({ counts, onOpen }: { counts: ProfileCounts | null; onOpen?: (which: keyof ProfileCounts) => void }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {(['posts', 'followers', 'following'] as const).map((k) => {
        const n = counts?.[k];
        const label = LABEL[k][n === 1 ? 0 : 1];
        return (
          <Pressable
            key={k}
            style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
            onPress={onOpen ? () => onOpen(k) : undefined}
            disabled={!onOpen}
            hitSlop={8}
            accessibilityRole={onOpen ? 'button' : undefined}
            accessibilityLabel={n === undefined ? label : `${n} ${label}`}
          >
            {n === undefined ? <Skeleton width={26} height={20} radius={6} style={{ marginVertical: 3 }} /> : <Text style={styles.num}>{short(n)}</Text>}
            <Text style={styles.label} numberOfLines={1}>{label}</Text>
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
  row: { flexDirection: 'row', marginTop: 12 },
  item: { flex: 1 },
  num: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3, color: colors.ink, fontVariant: ['tabular-nums'] },
  label: { fontSize: 13, color: colors.muted },
}));
