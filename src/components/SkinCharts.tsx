import { Text, View } from 'react-native';
import { fromKey, today } from '../dates';
import { CustomProduct, findProduct } from '../data/products';
import { weekStart, weeklyLogged } from '../stats';
import { createStyles, radius, useTheme } from '../theme';
import { JournalEntry, productUsage } from '../useAppData';
import { FadeIn } from './Motion';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKS = 8;
const BAR_H = 120;

/**
 * Home's two charts: days logged per week for the last 8 weeks, and the products you reach for most.
 * Empty history shows the same charts with faint placeholder bars.
 */
export function SkinCharts({ entries, customProducts }: { entries: JournalEntry[]; customProducts: CustomProduct[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const weeks = weeklyLogged(entries, WEEKS);
  const thisWeek = weekStart(today());
  const empty = entries.length === 0;
  const avg = weeks.reduce((n, w) => n + w.count, 0) / WEEKS;

  const usage = productUsage(entries);
  const top = Object.entries(usage)
    .sort((a, b) => b[1].count - a[1].count)
    .map(([id, u]) => ({ id, count: u.count, p: findProduct(id, customProducts) }))
    .filter((x) => !!x.p)
    .slice(0, 3);
  const most = top[0]?.count ?? 1;

  return (
    <View style={styles.wrap}>
      <FadeIn style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Consistency</Text>
          <Text style={styles.cardMeta}>{empty ? 'Last 8 weeks' : `${avg.toFixed(1)} days a week`}</Text>
        </View>
        <View style={styles.bars} accessibilityLabel={`Days logged per week: ${weeks.map((w) => w.count).join(', ')}`}>
          {weeks.map((w, i) => {
            const current = w.start === thisWeek;
            // Placeholder shapes when there's nothing yet, so the chart reads as "fill me in".
            const h = empty ? BAR_H * (0.18 + ((i * 37) % 50) / 100) : Math.max(6, (w.count / 7) * BAR_H);
            const d = fromKey(w.start);
            return (
              <View key={w.start} style={styles.barCol}>
                {!empty && <Text style={[styles.barVal, current && { color: colors.rose }]}>{w.count || ''}</Text>}
                <View
                  style={[
                    styles.bar,
                    { height: h },
                    empty ? styles.barGhost : current ? { backgroundColor: colors.rose } : w.count === 0 && styles.barZero,
                  ]}
                />
                <Text style={[styles.barLabel, current && { color: colors.rose, fontWeight: '600' }]}>
                  {current ? 'Now' : i % 2 === 0 ? `${MONTHS[d.getMonth()]} ${d.getDate()}` : ''}
                </Text>
              </View>
            );
          })}
        </View>
      </FadeIn>

      <FadeIn delay={80} style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>Most used</Text>
          <Text style={styles.cardMeta}>All time</Text>
        </View>
        {top.length === 0 ? (
          [0.8, 0.55, 0.35].map((w, i) => (
            <View key={i} style={styles.useRow}>
              <View style={[styles.useTrack, styles.barGhost, { width: `${w * 100}%` }]} />
            </View>
          ))
        ) : (
          top.map(({ id, count, p }) => (
            <View key={id} style={styles.useRow}>
              <View style={styles.useText}>
                <Text style={styles.useName} numberOfLines={1}>
                  <Text style={styles.useBrand}>{p!.brand} </Text>
                  {p!.name}
                </Text>
                <Text style={styles.useCount}>{count}×</Text>
              </View>
              <View style={styles.useTrack}>
                <View style={[styles.useFill, { width: `${(count / most) * 100}%` }]} />
              </View>
            </View>
          ))
        )}
        {top.length === 0 && <Text style={styles.hint}>Log the products you use and your favourites show up here.</Text>}
      </FadeIn>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { gap: 12, marginBottom: 22 },
  card: {
    backgroundColor: colors.card, borderRadius: radius + 4, borderCurve: 'continuous', padding: 18,
    borderWidth: 1, borderColor: colors.line,
  },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 16 },
  cardTitle: { fontSize: 17, fontWeight: '500', color: colors.ink },
  cardMeta: { fontSize: 13, color: colors.muted },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  barCol: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: BAR_H + 44 },
  barVal: { fontSize: 12, fontWeight: '700', color: colors.muted, marginBottom: 4, fontVariant: ['tabular-nums'] },
  bar: { width: '100%', borderRadius: 6, borderCurve: 'continuous', backgroundColor: colors.chart },
  barZero: { backgroundColor: colors.fill },
  barGhost: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line },
  barLabel: { fontSize: 10, fontWeight: '600', color: colors.muted, marginTop: 6, height: 14 },
  useRow: { marginBottom: 14 },
  useText: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 6 },
  useName: { flex: 1, fontSize: 15, color: colors.ink },
  useBrand: { color: colors.muted },
  useCount: { fontSize: 14, fontWeight: '500', color: colors.rose, fontVariant: ['tabular-nums'] },
  useTrack: { height: 6, borderRadius: 3, backgroundColor: colors.fill, overflow: 'hidden' },
  useFill: { height: '100%', borderRadius: 3, backgroundColor: colors.rose },
  hint: { fontSize: 13, color: colors.muted, lineHeight: 18 },
}));
