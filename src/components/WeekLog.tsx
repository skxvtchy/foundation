import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { addDays, fromKey, today } from '../dates';
import { EntryKind, kindOf } from '../entryKind';
import { skinScoreOn } from '../skinScore';
import { loggedDays, loggedStreak, photoDays, weekStart, weeklyLogged } from '../stats';
import { startRecord } from '../recordFlow';
import { createStyles, useTheme } from '../theme';
import { JournalEntry } from '../useAppData';
import { PressableScale } from './Motion';

const WEEKS = 12;
const DAYS = [0, 1, 2, 3, 4, 5, 6];

const short = (key: string) => fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

type Props = {
  entries: JournalEntry[];
  /** Someone else's profile: the entries are their public posts, with what each one is; `kind` is the picked tab. */
  posts?: { kinds: Record<string, EntryKind>; kind: EntryKind; onKind: (k: EntryKind) => void };
};

/** Like a training log: Skincare or Makeup, one week's numbers, and the days logged over 12 weeks. Tap a week to see it. */
export function WeekLog({ entries, posts }: Props) {
  const styles = useStyles();
  const { customProducts } = useApp();
  const [ownKind, setOwnKind] = useState<EntryKind>('skincare');
  const kind = posts?.kind ?? ownKind;
  const setKind = posts?.onKind ?? setOwnKind;
  const [picked, setPicked] = useState(WEEKS - 1);

  const mine = entries.filter((e) => (posts ? posts.kinds[e.id] : kindOf(e, customProducts)) === kind);
  const weeks = weeklyLogged(mine, WEEKS);
  const logged = loggedDays(mine);
  const streak = loggedStreak(mine);
  const { start, count } = weeks[picked];
  const end = addDays(start, 6);
  const inWeek = mine.filter((e) => e.date >= start && e.date <= end);
  const stars = inWeek.filter((e) => e.rating).map((e) => e.rating!);
  const stats: [label: string, value: string][] = [
    ['Days', String(count)],
    ['Photos', String(inWeek.filter((e) => e.photoUri).length)],
    posts
      ? ['Products', String(new Set(inWeek.flatMap((e) => e.productIds)).size)]
      : kind === 'skincare'
      ? ['Routine score', entries.length ? String(skinScoreOn(end < today() ? end : today(), loggedDays(entries), photoDays(entries))) : '–']
      : ['Average stars', stars.length ? (stars.reduce((a, b) => a + b, 0) / stars.length).toFixed(1) : '–'],
  ];

  return (
    <View style={styles.wrap}>
      <View style={styles.tabs}>
        {(['skincare', 'makeup'] as const).map((k) => (
          <Pressable key={k} onPress={() => setKind(k)} style={[styles.tab, kind === k && styles.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: kind === k }}>
            <Text style={[styles.tabText, kind === k && styles.tabTextOn]}>{k === 'skincare' ? 'Skincare' : 'Makeup'}</Text>
          </Pressable>
        ))}
      </View>
      {mine.length === 0 ? <EmptyLog kind={kind} theirs={!!posts} /> : (
      <>
      <Text style={styles.title}>{picked === WEEKS - 1 ? 'This week' : `${short(start)} – ${short(end)}`}</Text>
      <View style={styles.stats}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <Text style={styles.statLabel}>{label}</Text>
            <Text style={styles.statValue}>{value}</Text>
          </View>
        ))}
      </View>
      <View style={styles.captionRow}>
        <Text style={styles.caption}>{posts ? 'Days posted' : 'Days logged'}, past 12 weeks</Text>
        {streak > 0 && <Text style={styles.streak}>{streak}-day streak</Text>}
      </View>
      <DayGrid weeks={weeks} logged={logged} picked={picked} onPick={setPicked} />
      </>
      )}
    </View>
  );
}

/** Nothing logged (or posted) of this kind yet: this week as seven circles, and a way to fill in today's. */
function EmptyLog({ kind, theirs }: { kind: EntryKind; theirs: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const name = kind === 'skincare' ? 'skincare' : 'makeup';
  const start = weekStart(today());
  return (
    <View style={styles.empty}>
      {!theirs && (
        <View style={styles.emptyWeek}>
          {DAYS.map((d) => {
            const now = addDays(start, d) === today();
            return (
              <View key={d} style={styles.emptyDay}>
                <View style={[styles.emptyDot, now && styles.emptyNow]}>
                  {now && <SymbolView name={kind === 'skincare' ? { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' } : { ios: 'paintbrush.pointed.fill', android: 'brush', web: 'brush' }} size={15} tintColor="#fff" fallback={null} />}
                </View>
                <Text style={[styles.axis, now && styles.emptyToday]}>{fromKey(addDays(start, d)).toLocaleDateString(undefined, { weekday: 'narrow' })}</Text>
              </View>
            );
          })}
        </View>
      )}
      <Text style={styles.emptyTitle}>{theirs ? `No ${name} posts yet` : kind === 'skincare' ? 'Start your skincare streak' : 'Log your first look'}</Text>
      <Text style={styles.emptyText}>
        {theirs ? 'Their days show up here once they post.' : kind === 'skincare' ? 'One photo a day fills in your week.' : 'Snap your makeup and see how often you wear it.'}
      </Text>
      {!theirs && (
        <PressableScale style={styles.emptyBtn} onPress={startRecord} accessibilityRole="button">
          <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={14} tintColor={colors.bg} fallback={null} />
          <Text style={styles.emptyBtnText}>Log today</Text>
        </PressableScale>
      )}
    </View>
  );
}

/** A square for every day, a column per week, filled when that day was logged. Tap a week to pick it. */
function DayGrid({ weeks, logged, picked, onPick }: { weeks: { start: string; count: number }[]; logged: Set<string>; picked: number; onPick: (i: number) => void }) {
  const styles = useStyles();
  const now = today();
  const month = (key: string) => fromKey(key).toLocaleDateString(undefined, { month: 'short' });
  return (
    <View style={styles.gridRow}>
      <View style={styles.names}>
        {DAYS.map((d) => (
          <View key={d} style={styles.name}>
            <Text style={styles.axis}>{fromKey(addDays(weeks[0].start, d)).toLocaleDateString(undefined, { weekday: 'narrow' })}</Text>
          </View>
        ))}
      </View>
      {weeks.map((w, i) => (
        <Pressable
          key={w.start}
          style={styles.week}
          onPress={() => onPick(i)}
          accessibilityRole="button"
          accessibilityState={{ selected: i === picked }}
          accessibilityLabel={`Week of ${short(w.start)}, ${w.count} day${w.count === 1 ? '' : 's'}`}
        >
          <View style={[styles.days, i === picked && styles.daysOn]}>
            {DAYS.map((d) => {
              const day = addDays(w.start, d);
              return <View key={d} style={[styles.day, day > now && styles.later, logged.has(day) ? styles.done : day === now && styles.now]} />;
            })}
          </View>
          <View style={styles.month}>
            {i > 0 && month(w.start) !== month(weeks[i - 1].start) && <Text style={[styles.axis, styles.monthText]} numberOfLines={1}>{month(w.start)}</Text>}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  wrap: { paddingHorizontal: 20, paddingTop: 32, paddingBottom: 20 },
  // Same pill switcher as Home's.
  tabs: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginBottom: 20 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  tabOn: { backgroundColor: colors.card, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  tabText: { fontSize: 14, color: colors.muted },
  tabTextOn: { color: colors.ink, fontWeight: '500' },
  title: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  stats: { flexDirection: 'row', marginTop: 14 },
  stat: { flex: 1 },
  statLabel: { fontSize: 12, color: colors.muted },
  statValue: { fontSize: 22, fontWeight: '600', letterSpacing: -0.4, color: colors.ink, fontVariant: ['tabular-nums'], marginTop: 2 },
  captionRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 22, marginBottom: 8 },
  caption: { fontSize: 12, color: colors.muted },
  streak: { fontSize: 12, fontWeight: '600', color: colors.rose },
  gridRow: { flexDirection: 'row' },
  names: { width: 16, paddingTop: 2, paddingBottom: 24, gap: 4 },
  name: { flex: 1, justifyContent: 'center' },
  week: { flex: 1 },
  days: { padding: 2, borderRadius: 9, borderCurve: 'continuous', gap: 4 },
  daysOn: { backgroundColor: colors.roseSoft },
  day: { width: '100%', aspectRatio: 1, borderRadius: 6, borderCurve: 'continuous', backgroundColor: colors.fill },
  done: { backgroundColor: colors.rose },
  // Today, not logged yet
  now: { backgroundColor: colors.bg, borderWidth: 1.5, borderColor: colors.rose },
  later: { opacity: 0.35 },
  empty: {
    alignItems: 'center', paddingVertical: 24, paddingHorizontal: 18, borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.roseSoft,
  },
  emptyWeek: { flexDirection: 'row', alignSelf: 'stretch', marginBottom: 20 },
  emptyDay: { flex: 1, alignItems: 'center', gap: 6 },
  emptyDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  emptyNow: { backgroundColor: colors.rose },
  emptyToday: { color: colors.rose, fontWeight: '700' },
  emptyTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink, textAlign: 'center' },
  emptyText: { fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: 'center', marginTop: 4 },
  emptyBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 16, borderRadius: 999, backgroundColor: colors.inverse,
    paddingVertical: 12, paddingHorizontal: 22,
  },
  emptyBtnText: { fontSize: 15, fontWeight: '600', color: colors.bg },
  axis: { fontSize: 11, color: colors.muted },
  month: { height: 18, marginTop: 4 },
  monthText: { position: 'absolute', left: 2, width: 40 },
}));
