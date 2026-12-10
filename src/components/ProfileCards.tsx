import { ReactNode, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Member } from '../data/leaderboard';
import { fromKey, today } from '../dates';
import { Trophy } from '../stats';
import { colors, radius } from '../theme';

export function Card({ title, right, children }: { title: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <Text style={styles.cardTitle}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

/** Big-number stat with a delta vs last week. */
export function WeekStats({ items }: { items: { label: string; value: number; prev: number }[] }) {
  return (
    <View style={styles.weekRow}>
      {items.map((it) => {
        const diff = it.value - it.prev;
        return (
          <View key={it.label} style={styles.weekItem}>
            <Text style={styles.weekValue}>{it.value}</Text>
            <Text style={styles.weekLabel}>{it.label}</Text>
            <Text style={[styles.delta, diff > 0 ? styles.up : diff < 0 ? styles.down : null]}>
              {diff > 0 ? `▲ ${diff}` : diff < 0 ? `▼ ${-diff}` : '–'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** Days logged per week as bars on a full-height track (0–7 days). */
export function WeeklyBars({ weeks }: { weeks: { start: string; count: number }[] }) {
  const H = 96;
  const total = weeks.reduce((s, w) => s + w.count, 0);
  const avg = total / (weeks.length || 1);
  return (
    <View>
      <View style={styles.chartRow}>
        <View style={[styles.yAxis, { height: H }]}>
          <Text style={styles.axisText}>7</Text>
          <Text style={styles.axisText}>0</Text>
        </View>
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
      </View>
      <View style={styles.barAxis}>
        <Text style={styles.axisText}>
          {fromKey(weeks[0].start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </Text>
        <Text style={styles.axisText}>This week</Text>
      </View>
      <View style={styles.chartFoot}>
        <Text style={styles.footStat}>
          {total} <Text style={styles.footLabel}>{total === 1 ? 'day' : 'days'} logged</Text>
        </Text>
        <Text style={styles.footStat}>
          {avg.toFixed(1)} <Text style={styles.footLabel}>avg / week</Text>
        </Text>
        <Text style={styles.footStat}>
          {weeks[weeks.length - 1].count} <Text style={styles.footLabel}>this week</Text>
        </Text>
      </View>
    </View>
  );
}

/** 4 rows × 7 squares, like a contribution graph. */
export function Heatmap({ days }: { days: { key: string; logged: boolean; photo: boolean }[] }) {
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
        <Legend style={styles.heatCell} label="none" />
        <Legend style={[styles.heatCell, styles.heatLogged]} label="logged" />
        <Legend style={[styles.heatCell, styles.heatPhoto]} label="photo" />
      </View>
    </View>
  );
}

function Legend({ style, label }: { style: object; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[style, styles.legendSwatch]} />
      <Text style={styles.axisText}>{label}</Text>
    </View>
  );
}

type Board = 'streak' | 'days';

/** Ranked list of sample members with you slotted in. */
export function Leaderboard({ members, me }: { members: Member[]; me: Member }) {
  const [board, setBoard] = useState<Board>('streak');
  const ranked = [...members, me].sort((a, b) => b[board] - a[board]);
  const medals = ['🥇', '🥈', '🥉'];
  return (
    <View>
      <View style={styles.toggle}>
        {(
          [
            { key: 'streak', label: 'Streak' },
            { key: 'days', label: 'Days this month' },
          ] as { key: Board; label: string }[]
        ).map((b) => (
          <Pressable key={b.key} onPress={() => setBoard(b.key)} style={[styles.toggleBtn, board === b.key && styles.toggleOn]}>
            <Text style={[styles.toggleText, board === b.key && styles.toggleTextOn]}>{b.label}</Text>
          </Pressable>
        ))}
      </View>
      {ranked.map((m, i) => {
        const isMe = m.user === me.user;
        return (
          <View key={m.user} style={[styles.rankRow, isMe && styles.rankMe]}>
            <Text style={styles.rank}>{medals[i] ?? i + 1}</Text>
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

export function Trophies({ items }: { items: Trophy[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trophyRow} style={styles.trophyScroll}>
      {items.map((t) => (
        <View key={t.id} style={[styles.trophy, !t.earned && styles.trophyLocked]}>
          <View style={[styles.trophyBadge, t.earned ? styles.badgeOn : styles.badgeOff]}>
            <Text style={[styles.trophyIcon, !t.earned && { opacity: 0.35 }]}>{t.icon}</Text>
          </View>
          <Text style={styles.trophyTitle} numberOfLines={2}>
            {t.title}
          </Text>
          <Text style={styles.trophyDetail} numberOfLines={2}>
            {t.earned ? 'Earned' : t.detail}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.line,
    padding: 16, marginHorizontal: 16, marginBottom: 12,
  },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },

  weekRow: { flexDirection: 'row' },
  weekItem: { flex: 1 },
  weekValue: { fontSize: 30, fontWeight: '800', color: colors.ink },
  weekLabel: { fontSize: 12, color: colors.muted, fontWeight: '600', marginTop: 2 },
  delta: { fontSize: 12, fontWeight: '700', color: colors.muted, marginTop: 6 },
  up: { color: colors.good },
  down: { color: colors.bad },

  chartRow: { flexDirection: 'row', gap: 8 },
  yAxis: { justifyContent: 'space-between', paddingVertical: 0 },
  bars: { flex: 1, flexDirection: 'row', gap: 5 },
  barTrack: { flex: 1, height: '100%', borderRadius: 5, backgroundColor: colors.bg, justifyContent: 'flex-end', overflow: 'hidden' },
  barFill: { width: '100%', borderRadius: 5, backgroundColor: '#F2A7BE' },
  barNow: { backgroundColor: colors.rose },
  barAxis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, marginLeft: 18 },
  chartFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  footStat: { fontSize: 16, fontWeight: '800', color: colors.ink },
  footLabel: { fontSize: 12, fontWeight: '600', color: colors.muted },
  axisText: { fontSize: 11, color: colors.muted, fontWeight: '600' },

  heatRow: { flexDirection: 'row', gap: 6, marginBottom: 6 },
  heatCell: { flex: 1, height: 22, borderRadius: 5, backgroundColor: colors.line, borderWidth: 2, borderColor: 'transparent' },
  heatLogged: { backgroundColor: '#F2A7BE' },
  heatPhoto: { backgroundColor: colors.rose },
  heatToday: { borderColor: colors.ink },
  legend: { flexDirection: 'row', gap: 14, marginTop: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendSwatch: { flex: 0, width: 12, height: 12, borderRadius: 3, borderWidth: 0 },

  toggle: { flexDirection: 'row', gap: 6, marginBottom: 10 },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line },
  toggleOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  toggleText: { fontSize: 12, fontWeight: '700', color: colors.muted },
  toggleTextOn: { color: '#fff' },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 10 },
  rankMe: { backgroundColor: colors.roseSoft },
  rank: { width: 26, textAlign: 'center', fontSize: 15, fontWeight: '800', color: colors.muted },
  rankAvatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  rankAvatarText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  rankUser: { flex: 1, fontSize: 14, fontWeight: '700', color: colors.ink },
  rankValue: { fontSize: 16, fontWeight: '800', color: colors.ink },
  rankUnit: { fontSize: 12, fontWeight: '600', color: colors.muted },

  trophyScroll: { marginHorizontal: -16 },
  trophyRow: { paddingHorizontal: 16, gap: 10 },
  trophy: { width: 112, alignItems: 'center', padding: 12, borderRadius: 14, backgroundColor: colors.bg },
  trophyLocked: { opacity: 0.85 },
  trophyBadge: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  badgeOn: { backgroundColor: '#FFE7A3' },
  badgeOff: { backgroundColor: colors.line },
  trophyIcon: { fontSize: 26 },
  trophyTitle: { fontSize: 13, fontWeight: '800', color: colors.ink, textAlign: 'center' },
  trophyDetail: { fontSize: 11, color: colors.muted, textAlign: 'center', marginTop: 2 },
});
