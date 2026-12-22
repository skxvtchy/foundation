import { Fragment } from 'react';
import { Pressable, Text, View } from 'react-native';
import { createStyles } from '../theme';
import { Skeleton } from './Skeleton';

type Counts = { followers: number; following: number };

/** "2 followers • 2 following" on one line. Tappable when `onOpen` is given. */
export function FollowCounts({ counts, onOpen }: { counts: Counts | null; onOpen?: (tab: keyof Counts) => void }) {
  const styles = useStyles();
  if (!counts) return <View style={styles.row}><Skeleton width={170} height={18} radius={6} /></View>;
  return (
    <View style={styles.row}>
      {(['followers', 'following'] as const).map((k, i) => {
        const n = counts[k];
        const label = `${short(n)} ${k === 'followers' && n === 1 ? 'follower' : k}`;
        return (
          <Fragment key={k}>
            {i > 0 && <Text style={styles.text}>•</Text>}
            <Pressable
              style={({ pressed }) => pressed && { opacity: 0.6 }}
              onPress={onOpen ? () => onOpen(k) : undefined}
              disabled={!onOpen}
              hitSlop={12}
              accessibilityRole={onOpen ? 'button' : undefined}
              accessibilityLabel={label}
            >
              <Text style={styles.text}>{label}</Text>
            </Pressable>
          </Fragment>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 21, paddingHorizontal: 16, marginTop: 16 },
  text: { fontSize: 16, color: colors.ink },
}));
