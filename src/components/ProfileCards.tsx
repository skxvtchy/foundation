import { SymbolView } from 'expo-symbols';
import { ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Member } from '../data/leaderboard';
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

type Board = 'streak' | 'days';
const BOARDS: { key: Board; label: string }[] = [
  { key: 'streak', label: 'Streak' },
  { key: 'days', label: 'This month' },
];

/** Ranked list of sample members with you slotted in. */
export function Leaderboard({ members, me }: { members: Member[]; me: Member }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [board, setBoard] = useState<Board>('streak');
  const ranked = [...members, me].sort((a, b) => b[board] - a[board]);
  return (
    <View>
      {/* iOS-style segmented control */}
      <View style={styles.segment} accessibilityRole="tablist">
        {BOARDS.map((b) => {
          const on = board === b.key;
          return (
            <Pressable
              key={b.key}
              onPress={() => setBoard(b.key)}
              style={[styles.segmentBtn, on && styles.segmentOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
            >
              <Text style={[styles.segmentText, on && styles.segmentTextOn]}>{b.label}</Text>
            </Pressable>
          );
        })}
      </View>
      {ranked.map((m, i) => {
        const isMe = m.user === me.user;
        return (
          <View key={m.user} style={[styles.rankRow, isMe && styles.rankMe]}>
            <Text style={[styles.rank, i < 3 && styles.rankTop]}>{i + 1}</Text>
            <View style={[styles.rankAvatar, { backgroundColor: m.avatar }]}>
              <Text style={styles.rankAvatarText}>{m.user[0].toUpperCase()}</Text>
            </View>
            <Text style={[styles.rankUser, isMe && { color: colors.rose }]} numberOfLines={1}>
              {isMe ? 'You' : m.user}
            </Text>
            <Text style={styles.rankValue}>
              {m[board]}
              <Text style={styles.rankUnit}>{board === 'streak' ? ' d' : ' days'}</Text>
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Horizontally scrolling trophy tiles; sits directly on the grouped background. */
export function Trophies({ items }: { items: Trophy[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trophyRow}>
      {items.map((t, i) => (
        <FadeIn key={t.id} delay={Math.min(i * 50, 400)} style={styles.trophy}>
          <View style={[styles.trophyBadge, t.earned ? styles.badgeOn : styles.badgeOff]}>
            <View style={!t.earned && styles.trophyIconLocked}>
              <SymbolView name={t.icon} size={24} tintColor={t.earned ? colors.warn : colors.muted} fallback={null} />
            </View>
          </View>
          <Text style={[styles.trophyTitle, !t.earned && styles.locked]} numberOfLines={2}>
            {t.title}
          </Text>
          <Text style={styles.trophyDetail} numberOfLines={2}>
            {t.earned ? 'Earned' : t.detail}
          </Text>
        </FadeIn>
      ))}
    </ScrollView>
  );
}

const num = { fontVariant: ['tabular-nums' as const] };

const useStyles = createStyles((colors) => ({
  sectionHead: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline',
    paddingHorizontal: 20, marginTop: 28, marginBottom: 10,
  },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: colors.ink, letterSpacing: -0.3 },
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

  segment: {
    flexDirection: 'row', padding: 2, marginBottom: 10, borderRadius: 9, borderCurve: 'continuous',
    backgroundColor: 'rgba(118,118,128,0.12)',
  },
  segmentBtn: { flex: 1, alignItems: 'center', paddingVertical: 6, borderRadius: 7, borderCurve: 'continuous' },
  segmentOn: { backgroundColor: colors.card, boxShadow: '0 3px 8px rgba(0,0,0,0.12), 0 0 1px rgba(0,0,0,0.04)' },
  segmentText: { fontSize: 13, fontWeight: '500', color: colors.ink },
  segmentTextOn: { fontWeight: '600' },

  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 12, borderCurve: 'continuous' },
  rankMe: { backgroundColor: colors.roseSoft },
  rank: { width: 18, textAlign: 'center', fontSize: 15, fontWeight: '500', color: colors.tertiary, ...num },
  rankTop: { color: colors.ink, fontWeight: '600' },
  rankAvatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  rankAvatarText: { color: '#fff', fontWeight: '600', fontSize: 13 },
  rankUser: { flex: 1, fontSize: 15, fontWeight: '500', color: colors.ink },
  rankValue: { fontSize: 15, fontWeight: '600', color: colors.ink, ...num },
  rankUnit: { fontSize: 13, fontWeight: '400', color: colors.muted },

  trophyRow: { paddingHorizontal: 16, gap: 10 },
  trophy: {
    width: 116, alignItems: 'center', padding: 14, borderRadius: cardRadius, borderCurve: 'continuous',
    backgroundColor: colors.card,
  },
  trophyBadge: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  badgeOn: { backgroundColor: colors.gold },
  badgeOff: { backgroundColor: colors.grouped },
  trophyIconLocked: { opacity: 0.45 },
  trophyTitle: { fontSize: 13, fontWeight: '600', color: colors.ink, textAlign: 'center' },
  locked: { color: colors.muted },
  trophyDetail: { fontSize: 11, color: colors.muted, textAlign: 'center', marginTop: 2 },
}));
