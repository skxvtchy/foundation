import { SymbolView } from 'expo-symbols';
import { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { fromKey, today } from '../dates';
import { Trophy } from '../stats';
import { createStyles, useTheme } from '../theme';
import { FadeIn } from './Motion';

export const cardRadius = 22;

/** Section heading that sits above its content, like Health and Fitness. */
export function SectionHeader({ title, right }: { title: string; right?: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {typeof right === 'string' ? <Text style={styles.sectionMeta}>{right}</Text> : right}
    </View>
  );
}

/** A titled section with its content in a borderless white card. */
export function Card({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View>
      <SectionHeader title={title} right={right} />
      <View style={styles.card}>{children}</View>
    </View>
  );
}

/** Big-number stat with a delta vs last week. */
export function WeekStats({ items }: { items: { label: string; value: number; prev: number }[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.weekRow}>
      {items.map((it) => {
        const diff = it.value - it.prev;
        return (
          <View key={it.label} style={styles.weekItem}>
            <Text style={styles.weekValue}>{it.value}</Text>
            <Text style={styles.weekLabel}>{it.label}</Text>
            <View style={styles.deltaRow}>
              {diff !== 0 && (
                <SymbolView
                  name={diff > 0 ? { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' } : { ios: 'arrow.down', android: 'arrow_downward', web: 'arrow_downward' }}
                  size={11}
                  weight="bold"
                  tintColor={diff > 0 ? colors.good : colors.bad}
                  fallback={null}
                />
              )}
              <Text style={[styles.delta, diff > 0 ? styles.up : diff < 0 ? styles.down : null]}>
                {diff > 0 ? diff : diff < 0 ? -diff : 'Same'}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Days logged per week as bars on a full-height track (0–7 days). */
export function WeeklyBars({ weeks }: { weeks: { start: string; count: number }[] }) {
  const styles = useStyles();
  const H = 88;
  const total = weeks.reduce((s, w) => s + w.count, 0);
  const avg = total / (weeks.length || 1);
  return (
    <View>
      <View style={[styles.bars, { height: H }]}>
        {weeks.map((w, i) => {
          const last = i === weeks.length - 1;
          return (
            <View key={w.start} style={styles.barTrack}>
              {w.count > 0 && (
                <View style={[styles.barFill, { height: `${(w.count / 7) * 100}%` }, last && styles.barNow]} />
              )}
            </View>
          );
        })}
      </View>
      <View style={styles.barAxis}>
        <Text style={styles.axisText}>
          {fromKey(weeks[0].start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </Text>
        <Text style={styles.axisText}>This week</Text>
      </View>
      <View style={styles.chartFoot}>
        <FootStat value={total} label={total === 1 ? 'day logged' : 'days logged'} />
        <FootStat value={avg.toFixed(1)} label="avg / week" />
        <FootStat value={weeks[weeks.length - 1].count} label="this week" />
      </View>
    </View>
  );
}

function FootStat({ value, label }: { value: number | string; label: string }) {
  const styles = useStyles();
  return (
    <View>
      <Text style={styles.footValue}>{value}</Text>
      <Text style={styles.footLabel}>{label}</Text>
    </View>
  );
}

/** 4 rows × 7 squares, like a contribution graph. */
export function Heatmap({ days }: { days: { key: string; logged: boolean; photo: boolean }[] }) {
  const styles = useStyles();
  const t = today();
  return (
    <View>
      {Array.from({ length: 4 }, (_, r) => (
        <View key={r} style={styles.heatRow}>
          {days.slice(r * 7, r * 7 + 7).map((d) => (
            <View
              key={d.key}
              style={[
                styles.heatCell,
                d.photo ? styles.heatPhoto : d.logged ? styles.heatLogged : null,
                d.key === t && styles.heatToday,
              ]}
            />
          ))}
        </View>
      ))}
      <View style={styles.legend}>
        <Legend swatch={null} label="None" />
        <Legend swatch={styles.heatLogged} label="Logged" />
        <Legend swatch={styles.heatPhoto} label="Photo" />
      </View>
    </View>
  );
}

function Legend({ swatch, label }: { swatch: object | null; label: string }) {
  const styles = useStyles();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendSwatch, swatch]} />
      <Text style={styles.axisText}>{label}</Text>
    </View>
  );
}

/** Every trophy, earned ones first; the rest are greyed out with a lock and what it takes to earn them. */
export function Trophies({ items }: { items: Trophy[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const sorted = [...items.filter((t) => t.earned), ...items.filter((t) => !t.earned)];
  return (
    <View style={styles.trophyGrid}>
      {sorted.map((t, i) => (
        <FadeIn key={t.id} delay={Math.min(i * 50, 400)} style={styles.trophyCell}>
          <View style={styles.trophy} accessible accessibilityLabel={`${t.title}, ${t.earned ? 'earned' : `not earned yet: ${t.detail}`}`}>
            <View style={[styles.trophyBadge, t.earned ? styles.badgeOn : styles.badgeOff]}>
              <SymbolView name={t.icon} size={24} tintColor={t.earned ? colors.warn : colors.tertiary} fallback={null} />
              {!t.earned && (
                <View style={styles.trophyLock}>
                  <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={10} tintColor={colors.muted} fallback={null} />
                </View>
              )}
            </View>
            <Text style={[styles.trophyTitle, !t.earned && styles.locked]} numberOfLines={2}>{t.title}</Text>
            <Text style={styles.trophyDetail} numberOfLines={3}>{t.earned ? 'Earned' : t.detail}</Text>
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

const num = { fontVariant: ['tabular-nums' as const] };

const useStyles = createStyles((colors) => ({
  sectionHead: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
    paddingHorizontal: 20, marginTop: 28, marginBottom: 10,
  },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 },
  sectionMeta: { fontSize: 13, color: colors.muted },
  card: {
    backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous',
    padding: 16, marginHorizontal: 16,
  },

  weekRow: { flexDirection: 'row' },
  weekItem: { flex: 1 },
  weekValue: { fontSize: 28, fontWeight: '600', color: colors.ink, letterSpacing: -0.5, ...num },
  weekLabel: { fontSize: 13, color: colors.muted, marginTop: 1 },
  deltaRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 6 },
  delta: { fontSize: 13, fontWeight: '600', color: colors.tertiary, ...num },
  up: { color: colors.good },
  down: { color: colors.bad },

  bars: { flexDirection: 'row', gap: 5 },
  barTrack: {
    flex: 1, height: '100%', borderRadius: 6, borderCurve: 'continuous',
    backgroundColor: colors.grouped, justifyContent: 'flex-end', overflow: 'hidden',
  },
  barFill: { width: '100%', borderRadius: 6, backgroundColor: colors.chart },
  barNow: { backgroundColor: colors.rose },
  barAxis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  chartFoot: {
    flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator,
  },
  footValue: { fontSize: 17, fontWeight: '600', color: colors.ink, ...num },
  footLabel: { fontSize: 12, color: colors.muted, marginTop: 1 },
  axisText: { fontSize: 12, color: colors.muted },

  heatRow: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  heatCell: {
    flex: 1, height: 24, borderRadius: 6, borderCurve: 'continuous', backgroundColor: colors.grouped,
    borderWidth: 1.5, borderColor: 'transparent',
  },
  heatLogged: { backgroundColor: colors.chart },
  heatPhoto: { backgroundColor: colors.rose },
  heatToday: { borderColor: colors.inverse },
  legend: { flexDirection: 'row', gap: 14, marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendSwatch: { width: 10, height: 10, borderRadius: 3, backgroundColor: colors.grouped },

  trophyGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 11 },
  trophyCell: { width: '33.333%', padding: 5 },
  trophy: {
    flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 8, borderRadius: cardRadius, borderCurve: 'continuous',
    backgroundColor: colors.card,
  },
  trophyLock: {
    position: 'absolute', right: -3, bottom: -3, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line,
  },
  trophyBadge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  badgeOn: { backgroundColor: colors.gold },
  badgeOff: { backgroundColor: colors.fill },
  trophyTitle: { fontSize: 13, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  locked: { color: colors.muted },
  trophyDetail: { fontSize: 11, color: colors.muted, textAlign: 'center', marginTop: 2 },
}));
