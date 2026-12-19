import { SymbolView } from 'expo-symbols';
import { BottomSheet } from '../components/BottomSheet';
import { Image } from '../components/CachedImage';
import { ReactNode, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { pickPhoto, savePhoto } from '../photos';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, formatDate, fromKey, toKey, today } from '../dates';
import { radius, createStyles, useTheme } from '../theme';
import { FadeIn, PressableScale } from '../components/Motion';
import { CustomProduct, findProduct } from '../data/products';
import { JournalEntry } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  onCapture: () => void; // take today's photo
  inTabs?: boolean; // shown inside the tab bar (default) vs. as its own page
  onOpen: (entry: JournalEntry) => void;
  /** A past day with nothing logged: start an entry for that date. */
  onOpenDay?: (date: string) => void;
  customProducts: CustomProduct[];
  /** Replaces the "Skincare History" title (Home puts its greeting and avatar here). */
  header?: ReactNode;
  /** Shown under the streak card (Home's charts). */
  children?: ReactNode;
  /** Hide the floating "Record today" button (Home has the tab bar's + for that). */
  hideRecord?: boolean;
  /** Leave out the big photo of today (the Makeup tab shows its own card). */
  hideToday?: boolean;
};

const FLAME = { ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' } as const;

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** One entry per day: prefer a real photo, then any photo, then any entry. */
function byDay(entries: JournalEntry[]) {
  const map = new Map<string, JournalEntry>();
  const rank = (e: JournalEntry) => (e.photoUri && !e.lookId ? 2 : e.photoUri ? 1 : 0);
  for (const e of entries) {
    const cur = map.get(e.date);
    if (!cur || rank(e) > rank(cur)) map.set(e.date, e);
  }
  return map;
}

/** Consecutive days with a photo, ending today (or yesterday if today isn't done yet). */
function streak(days: Map<string, JournalEntry>) {
  let key = days.get(today())?.photoUri ? today() : addDays(today(), -1);
  let n = 0;
  while (days.get(key)?.photoUri) {
    n++;
    key = addDays(key, -1);
  }
  return n;
}

/** Month starts (YYYY-MM-01) from the current month back to the earliest entry, newest first. */
function months(entries: JournalEntry[]) {
  const now = fromKey(today());
  const earliest = entries.length ? fromKey(entries[entries.length - 1].date) : now;
  const out: Date[] = [];
  const d = new Date(now.getFullYear(), now.getMonth(), 1);
  while (d >= new Date(earliest.getFullYear(), earliest.getMonth(), 1)) {
    out.push(new Date(d));
    d.setMonth(d.getMonth() - 1);
  }
  return out;
}

const STRIP_DAYS = 7;
/** Height of the native tab bar the screen scrolls under (on web it sits at the top). */
const TAB_BAR = Platform.select({ ios: 62, android: 80, default: 0 });
const SHORT_DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Longest run of consecutive photo days ever. */
function bestStreak(days: Map<string, JournalEntry>) {
  const keys = [...days.keys()].filter((k) => days.get(k)?.photoUri).sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const k of keys) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}

export function JournalScreen({ entries, onCapture, onOpen, onOpenDay, inTabs = true, header, children, hideRecord, hideToday }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [showCalendar, setShowCalendar] = useState(false);
  const insets = useSafeAreaInsets();
  const recordBottom = insets.bottom + (inTabs ? TAB_BAR : 0) + 12;
  const days = byDay(entries);
  const t = today();
  const todayEntry = days.get(t);
  const todayPhoto = todayEntry?.photoUri;
  const { customProducts, saveEntry } = useApp();
  // Names of the products tagged on today's entries.
  const todayTags = [
    ...new Set(
      entries
        .filter((e) => e.date === t)
        .flatMap((e) => e.productIds)
        .map((id) => findProduct(id, customProducts)?.name)
        .filter((n): n is string => !!n),
    ),
  ];
  const changeTodayPhoto = () => {
    if (!todayEntry) return;
    const pickFrom = async (source: 'camera' | 'library') => {
      try {
        const p = await pickPhoto(source, false, source === 'camera');
        if (p) saveEntry({ ...todayEntry, photoUri: await savePhoto(p.uri) });
      } catch {
        // Cancelled or no permission; pickPhoto already explained.
      }
    };
    Alert.alert('Change today’s photo', undefined, [
      { text: 'Take photo', onPress: () => pickFrom('camera') },
      { text: 'Upload from library', onPress: () => pickFrom('library') },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };
  const run = streak(days);
  const best = Math.max(bestStreak(days), run);
  const photoDays = [...days.values()].filter((e) => e.photoUri).length;
  const stripKeys = Array.from({ length: STRIP_DAYS }, (_, i) => addDays(t, i - STRIP_DAYS + 1));
  // Days that belong to the current streak get a connected rose outline.
  const inStreak = new Set(Array.from({ length: run }, (_, i) => addDays(todayPhoto ? t : addDays(t, -1), -i)));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.body, !todayPhoto && !hideRecord && { paddingBottom: recordBottom + 80 }]}
      >
        {header ?? (
          <View style={styles.headRow}>
            <Text style={styles.title}>Skincare History</Text>
            <Text style={styles.sub}>{photoDays} {photoDays === 1 ? 'day' : 'days'} captured</Text>
          </View>
        )}

        {/* The last 7 days as photos, spread across the width, then "See all" for the full calendar */}
        <View style={styles.weekHead}>
          <Text style={styles.weekTitle}>Daily activity</Text>
          <Pressable onPress={() => setShowCalendar(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="See all days">
            <Text style={styles.weekLink}>See all</Text>
          </Pressable>
        </View>
        <View style={styles.weekRow}>
          {stripKeys.map((key) => {
            const e = days.get(key);
            const isToday = key === t;
            const d = fromKey(key);
            return (
              <Pressable
                key={key}
                onPress={() => (e ? onOpen(e) : isToday ? onCapture() : onOpenDay?.(key))}
                disabled={!e && !isToday && !onOpenDay}
                style={styles.tileWrap}
                accessibilityLabel={`${formatDate(key)}${e?.photoUri ? ', photo' : ''}`}
              >
                <View style={[styles.tile, inStreak.has(key) && styles.tileStreak, isToday && styles.tileToday]}>
                  {e?.photoUri ? (
                    <Image source={{ uri: e.photoUri }} style={StyleSheet.absoluteFill} />
                  ) : isToday ? (
                    <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={18} tintColor={colors.rose} fallback={<Text style={styles.tilePlus}>+</Text>} />
                  ) : (
                    <Text style={styles.tileNum}>{d.getDate()}</Text>
                  )}
                  {e?.photoUri && <Text style={styles.tileNumOnPhoto}>{d.getDate()}</Text>}
                </View>
                <Text style={[styles.tileDay, isToday && { color: colors.rose }]}>{isToday ? 'Today' : SHORT_DAY[d.getDay()]}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* The full calendar opens in a bottom sheet; tapping a day there closes it and opens that day. */}
        <BottomSheet visible={showCalendar} onClose={() => setShowCalendar(false)} style={styles.calSheet}>
            <View>
              <View style={styles.calHead}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.calTitle}>Your calendar</Text>
                  <Text style={styles.calSub}>
                    {days.size} day{days.size === 1 ? '' : 's'} logged · {[...days.values()].filter((e) => e.photoUri).length} with photos
                  </Text>
                </View>
                <Pressable onPress={() => setShowCalendar(false)} hitSlop={10} style={styles.calClose} accessibilityRole="button" accessibilityLabel="Close">
                  <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={13} weight="semibold" tintColor={colors.ink} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
                {months(entries).map((m) => (
                  <Month
                    key={toKey(m)}
                    start={m}
                    days={days}
                    onOpen={(e) => {
                      setShowCalendar(false);
                      onOpen(e);
                    }}
                    onCapture={() => {
                      setShowCalendar(false);
                      onCapture();
                    }}
                    onOpenDay={
                      onOpenDay
                        ? (d) => {
                            setShowCalendar(false);
                            onOpenDay(d);
                          }
                        : undefined
                    }
                  />
                ))}
              </ScrollView>
            </View>
        </BottomSheet>

        {children}

        {/* Streak stats */}
        <FadeIn style={styles.statsCard}>
          <View style={styles.statMain}>
            <View style={styles.flame}>
              <SymbolView name={FLAME} size={26} tintColor={colors.rose} fallback={null} />
            </View>
            <View>
              <Text style={styles.statBig}>{run}</Text>
              <Text style={styles.statLabel}>day streak</Text>
            </View>
          </View>
          <View style={styles.statDivider} />
          <Stat value={best} label="Best" />
          <View style={styles.statDivider} />
          <Stat value={photoDays} label="Total" />
        </FadeIn>

        {/* Today */}
        {todayPhoto && todayEntry && !hideToday ? (
          <FadeIn delay={80}>
            {/* Small photo with an edit badge; what you used today, tagged, beside it */}
            <PressableScale style={styles.today} scaleTo={0.98} onPress={() => onOpen(todayEntry)} accessibilityRole="button" accessibilityLabel="Open today">
              <Pressable onPress={changeTodayPhoto} style={styles.todayThumbWrap} accessibilityRole="button" accessibilityLabel="Change today’s photo">
                <Image source={{ uri: todayPhoto }} style={styles.todayImg} />
                <View style={styles.todayEdit}>
                  <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={12} weight="semibold" tintColor="#fff" />
                </View>
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.todayKicker}>Today</Text>
                <Text style={styles.todayHead}>{todayTags.length ? `${todayTags.length} product${todayTags.length === 1 ? '' : 's'} used` : 'Nothing tagged yet'}</Text>
                <View style={styles.tagWrap}>
                  {todayTags.slice(0, 4).map((name) => (
                    <Text key={name} style={styles.tag} numberOfLines={1}>{name}</Text>
                  ))}
                  {todayTags.length > 4 && <Text style={styles.tag}>+{todayTags.length - 4}</Text>}
                  {todayTags.length === 0 && <Text style={[styles.tag, styles.tagAdd]}>+ Tag products</Text>}
                </View>
                {!!todayEntry.note && <Text style={styles.todayNote} numberOfLines={2}>{todayEntry.note}</Text>}
              </View>
            </PressableScale>
          </FadeIn>
        ) : null}

        {/* Nothing logged yet: dashed outlines show where today's photo, progress and timeline will go. */}
        {entries.length === 0 && <EmptyHistory onCapture={onCapture} />}

        {/* Timeline: every day you logged, newest first, as a photo grid */}
        {entries.length > 0 && <Text style={[styles.sectionTitle, { marginTop: 8 }]}>Timeline</Text>}
        <View style={styles.tlGrid}>
          {[...days.values()]
            .sort((a, b) => b.date.localeCompare(a.date))
            .map((e, idx) => {
              const count = new Set(entries.filter((x) => x.date === e.date).flatMap((x) => x.productIds)).size;
              return (
                <FadeIn key={e.date} delay={Math.min(160 + idx * 30, 400)} style={styles.tlCell}>
                  <PressableScale onPress={() => onOpen(e)} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={`Open ${formatDate(e.date)}`}>
                    {e.photoUri ? (
                      <Image source={{ uri: e.photoUri }} style={styles.tlImg} />
                    ) : (
                      <View style={[styles.tlImg, styles.tlNoPhoto]}>
                        <SymbolView name={{ ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' }} size={20} tintColor={colors.muted} fallback={null} />
                        <Text style={styles.tlMeta}>{count} product{count === 1 ? '' : 's'}</Text>
                      </View>
                    )}
                    {inStreak.has(e.date) && (
                      <View style={styles.tlFlame}>
                        <SymbolView name={FLAME} size={11} tintColor={colors.rose} fallback={null} />
                      </View>
                    )}
                    <Text style={styles.tlDate} numberOfLines={1}>{e.date === t ? 'Today' : formatDate(e.date)}</Text>
                  </PressableScale>
                </FadeIn>
              );
            })}
        </View>
      </ScrollView>


      {/* Record button, like Strava's: pinned just above the tab bar */}
      {!todayPhoto && !hideRecord && (
        <View style={[styles.recordBar, { bottom: recordBottom }]} pointerEvents="box-none">
          <PressableScale
            onPress={onCapture}
            style={styles.record}
            accessibilityRole="button"
            accessibilityLabel="Record today’s photo"
          >
            <View style={styles.recordDot} />
            <Text style={styles.recordText}>Record today</Text>
            {run > 0 && (
              <View style={styles.recordStreak}>
                <SymbolView name={FLAME} size={13} tintColor="#fff" fallback={null} />
                <Text style={styles.recordStreakText}>{run}</Text>
              </View>
            )}
          </PressableScale>
        </View>
      )}
    </View>
  );
}

/** Placeholder layout for a brand-new history: the same shapes as the real thing, outlined and empty. */
function EmptyHistory({ onCapture }: { onCapture: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <FadeIn delay={80}>
      <PressableScale
        style={[styles.today, styles.ghost, styles.ghostToday]}
        scaleTo={0.98}
        onPress={onCapture}
        accessibilityRole="button"
        accessibilityLabel="Take today’s photo"
      >
        <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={34} tintColor={colors.rose} fallback={null} />
        <Text style={styles.todayTitle}>Your first photo goes here</Text>
        <Text style={styles.todaySub}>Snap your skin each day to track your streak and see your progress.</Text>
      </PressableScale>

      <Text style={[styles.sectionTitle, { marginTop: 8 }]}>Timeline</Text>
      <View style={styles.tlGrid}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={[styles.tlCell, { opacity: 1 - i * 0.12 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={[styles.tlImg, styles.ghost]} />
          </View>
        ))}
      </View>
    </FadeIn>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  const styles = useStyles();
  return (
    <View style={styles.stat}>
      <Text style={styles.statVal}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Month({
  start,
  days,
  onOpen,
  onCapture,
  onOpenDay,
}: {
  start: Date;
  days: Map<string, JournalEntry>;
  onOpen: (e: JournalEntry) => void;
  onCapture: () => void;
  onOpenDay?: (date: string) => void;
}) {
  const styles = useStyles();
  const t = today();
  const count = new Date(start.getFullYear(), start.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = Array(start.getDay()).fill(null);
  for (let i = 1; i <= count; i++) cells.push(toKey(new Date(start.getFullYear(), start.getMonth(), i)));
  while (cells.length % 7) cells.push(null);

  return (
    <View style={styles.month}>
      <Text style={styles.sectionTitle}>
        {start.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
      </Text>
      <View style={styles.week}>
        {WEEKDAYS.map((d, i) => (
          <Text key={i} style={styles.weekday}>
            {d}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }, (_, w) => (
      <View key={w} style={styles.week}>
        {cells.slice(w * 7, w * 7 + 7).map((key, i) => {
          if (!key) return <View key={i} style={styles.cell} />;
          const e = days.get(key);
          const isToday = key === t;
          const future = key > t;
          const day = Number(key.slice(8));
          return (
            <View key={key} style={styles.cell}>
              <Pressable
                disabled={future || (!e && !isToday && !onOpenDay)}
                onPress={() => (e ? onOpen(e) : isToday ? onCapture() : onOpenDay?.(key))}
                style={[styles.day, isToday && styles.dayToday]}
                accessibilityLabel={`${formatDate(key)}${e?.photoUri ? ', photo' : ''}`}
              >
                {e?.photoUri ? (
                  <>
                    <Image source={{ uri: e.photoUri }} style={StyleSheet.absoluteFill} />
                    <Text style={styles.dayNumOnPhoto}>{day}</Text>
                  </>
                ) : (
                  <>
                    <Text style={[styles.dayNum, future && styles.dayFuture]}>{day}</Text>
                    {e && <View style={styles.noteDot} />}
                  </>
                )}
              </Pressable>
            </View>
          );
        })}
      </View>
      ))}
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  body: { padding: 20, paddingBottom: 40 },
  headRow: { marginBottom: 14 },
  title: { fontSize: 30, fontWeight: '600', color: colors.ink },
  sub: { color: colors.muted, fontSize: 14, marginTop: 2 },

  statsCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.roseTint, borderRadius: radius + 4,
    paddingVertical: 18, paddingHorizontal: 18, marginBottom: 14, borderCurve: 'continuous',
    borderWidth: 1, borderColor: colors.roseSoft,
  },
  statMain: { flex: 1.4, flexDirection: 'row', alignItems: 'center', gap: 12 },
  flame: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.card,
  },
  statBig: { color: colors.ink, fontSize: 36, fontWeight: '400', fontVariant: ['tabular-nums'], lineHeight: 40, letterSpacing: -0.5 },
  stat: { flex: 1, alignItems: 'center' },
  statVal: { color: colors.ink, fontSize: 22, fontWeight: '400', fontVariant: ['tabular-nums'] },
  statLabel: { color: colors.muted, fontSize: 12, fontWeight: '500' },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: colors.separator },

  weekHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  weekTitle: { fontSize: 17, fontWeight: '500', color: colors.ink },
  weekLink: { fontSize: 14, fontWeight: '600', color: colors.rose },
  // Seven days, evenly spread with room between them.
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 22 },
  tileWrap: { alignItems: 'center', gap: 5 },
  tile: {
    width: 42, height: 54, borderRadius: 12, overflow: 'hidden', backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.line,
  },
  tileStreak: { borderColor: colors.rose },
  tileToday: { borderColor: colors.rose, borderStyle: 'dashed' },
  tileNum: { color: colors.muted, fontSize: 15, fontWeight: '500', fontVariant: ['tabular-nums'] },
  tilePlus: { color: colors.rose, fontSize: 26, fontWeight: '300' },
  tileNumOnPhoto: {
    position: 'absolute', bottom: 3, left: 6, color: '#fff', fontWeight: '600', fontSize: 12,
    textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3,
  },
  tileDay: { color: colors.muted, fontSize: 11, fontWeight: '500' },
  calSheet: {
    backgroundColor: colors.card, maxHeight: '85%',
  },
  calHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  calTitle: { fontSize: 22, color: colors.ink },
  calSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  calClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },

  // Three photos per row; each opens that day.
  tlGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  tlCell: { width: '33.333%', padding: 4, marginBottom: 6 },
  tlImg: { width: '100%', aspectRatio: 4 / 5, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.fill },
  tlNoPhoto: { alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  tlFlame: {
    position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, alignItems: 'center',
    justifyContent: 'center', backgroundColor: colors.card,
  },
  tlDate: { fontSize: 12, fontWeight: '500', color: colors.ink, marginTop: 5 },
  tlMeta: { fontSize: 11, color: colors.muted },
  recordBar: { position: 'absolute', left: 20, right: 20 },
  record: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.rose,
    borderRadius: 999, paddingVertical: 16,
    shadowColor: colors.rose, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  recordStreak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  recordStreakText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  recordDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
  recordText: { color: '#fff', fontSize: 17, fontWeight: '600' },

  today: {
    flexDirection: 'row', gap: 14, backgroundColor: colors.card, borderRadius: radius + 4, padding: 12, marginBottom: 24,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  todayThumbWrap: { width: 104, height: 132 },
  todayImg: { width: 104, height: 132, borderRadius: radius, backgroundColor: colors.line },
  todayEdit: {
    position: 'absolute', right: -6, bottom: -6, width: 30, height: 30, borderRadius: 15, backgroundColor: colors.ink,
    alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.card,
  },
  todayKicker: { fontSize: 12, fontWeight: '600', color: colors.rose, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 },
  todayHead: { fontSize: 17, fontWeight: '600', color: colors.ink, marginTop: 2 },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  tag: { fontSize: 12, color: colors.ink, backgroundColor: colors.fill, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, overflow: 'hidden', maxWidth: '100%' },
  tagAdd: { color: colors.rose, backgroundColor: colors.roseSoft },
  todayNote: { fontSize: 13, color: colors.muted, marginTop: 8, lineHeight: 17 },
  ghost: { backgroundColor: 'transparent', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.line },
  ghostToday: {
    flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 28, paddingVertical: 40,
    borderColor: colors.rose,
  },
  todayTitle: { fontSize: 19, fontWeight: '500', color: colors.ink, textAlign: 'center', marginTop: 4 },
  todaySub: { color: colors.muted, textAlign: 'center', marginTop: 6, lineHeight: 20 },

  sectionTitle: { fontSize: 17, fontWeight: '500', color: colors.ink, marginBottom: 12 },

  month: { marginBottom: 24 },
  week: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  cell: { flex: 1, padding: 2 },
  day: {
    aspectRatio: 3 / 4, borderRadius: 8, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
    backgroundColor: colors.card,
  },
  dayToday: { borderWidth: 2, borderColor: colors.rose },
  dayNum: { color: colors.ink, fontWeight: '600', fontSize: 14 },
  dayFuture: { color: colors.line },
  dayNumOnPhoto: {
    position: 'absolute', bottom: 3, left: 5, color: '#fff', fontWeight: '600', fontSize: 12,
    textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3,
  },
  noteDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.rose, marginTop: 3 },
}));
