import { useState } from 'react';
import { Text, View } from 'react-native';
import { skinScore } from '../skinScore';
import { createStyles, radius, useTheme } from '../theme';
import { JournalEntry } from '../useAppData';
import { FadeIn } from './Motion';

const CHART_H = 64;
const LINE = 2;

/** Home's skin score: the number, the change since last week and a 30-day trend line. */
export function SkinScoreCard({ entries }: { entries: JournalEntry[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const { score, series, change } = skinScore(entries);
  const empty = entries.length === 0;

  // Points of the trend line, scaled to 0–100 so a flat 0 sits on the bottom.
  const pts = series.map((v, i) => ({
    x: (i / (series.length - 1)) * width,
    y: CHART_H - LINE - (v / 100) * (CHART_H - LINE * 2),
  }));
  const last = pts[pts.length - 1];

  return (
    <FadeIn style={styles.card}>
      <View style={styles.left}>
        <Text style={styles.label}>Routine score</Text>
        <Text style={styles.score}>{score}</Text>
        <Text style={[styles.change, change > 0 && { color: colors.good }, change < 0 && { color: colors.bad }]}>
          {empty ? 'Log today to start' : change === 0 ? 'Same as last week' : `${change > 0 ? '↑' : '↓'} ${Math.abs(change)} since last week`}
        </Text>
      </View>
      <View style={styles.right}>
        <View
          style={styles.chart}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          accessibilityLabel={`Routine score over the last 30 days, now ${score} out of 100`}
        >
          {width > 0 &&
            pts.slice(1).map((p, i) => {
              // Each segment is a thin bar from the previous point, rotated into place.
              const a = pts[i];
              const dx = p.x - a.x;
              const dy = p.y - a.y;
              const len = Math.hypot(dx, dy);
              return (
                <View
                  key={i}
                  style={[
                    styles.seg,
                    empty && styles.segGhost,
                    {
                      width: len + 1,
                      left: (a.x + p.x) / 2 - len / 2,
                      top: (a.y + p.y) / 2 - LINE / 2,
                      transform: [{ rotate: `${Math.atan2(dy, dx)}rad` }],
                    },
                  ]}
                />
              );
            })}
          {width > 0 && !empty && <View style={[styles.dot, { left: last.x - 4, top: last.y - 4 }]} />}
        </View>
        <Text style={styles.caption}>Your routine, last 30 days</Text>
      </View>
    </FadeIn>
  );
}

const useStyles = createStyles((colors) => ({
  card: {
    flexDirection: 'row', alignItems: 'stretch', gap: 16, backgroundColor: colors.roseTint, borderRadius: radius + 4,
    borderCurve: 'continuous', padding: 18, marginBottom: 12, borderWidth: 1, borderColor: colors.roseSoft,
  },
  left: { justifyContent: 'space-between' },
  label: { fontSize: 13, color: colors.muted },
  score: { fontSize: 44, fontWeight: '300', color: colors.ink, letterSpacing: -1, fontVariant: ['tabular-nums'], marginVertical: 2 },
  change: { fontSize: 12, color: colors.muted },
  right: { flex: 1, justifyContent: 'flex-end' },
  chart: { height: CHART_H },
  seg: { position: 'absolute', height: LINE, borderRadius: 1, backgroundColor: colors.rose },
  segGhost: { backgroundColor: colors.control, opacity: 0.6 },
  dot: { position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: colors.rose },
  caption: { fontSize: 11, color: colors.muted, textAlign: 'right', marginTop: 8 },
}));
