import { SymbolView } from 'expo-symbols';
import { ComponentRef, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, daysBetween, formatDate, fromKey, toKey, today } from '../dates';
import { radius, createStyles, useTheme } from '../theme';
import { FadeIn, PressableScale } from '../components/Motion';
import { ProductThumb } from '../components/ProductThumb';
import { CustomProduct, findProduct } from '../data/products';
import { JournalEntry } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  onCapture: () => void; // take today's photo
  inTabs?: boolean; // shown inside the tab bar (default) vs. as its own page
  onOpen: (entry: JournalEntry) => void;
  customProducts: CustomProduct[];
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

const STRIP_DAYS = 30;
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

export function JournalScreen({ entries, onCapture, onOpen, customProducts, inTabs = true }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [showCalendar, setShowCalendar] = useState(false);
  const insets = useSafeAreaInsets();
  const recordBottom = insets.bottom + (inTabs ? TAB_BAR : 0) + 12;
  const strip = useRef<ComponentRef<typeof ScrollView>>(null);
  const days = byDay(entries);
  const t = today();
  const todayEntry = days.get(t);
  const todayPhoto = todayEntry?.photoUri;
  const real = entries.filter((e) => e.photoUri && !e.lookId);
  const first = real[real.length - 1];
  const latest = real[0];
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
        contentContainerStyle={[styles.body, !todayPhoto && { paddingBottom: recordBottom + 80 }]}
      >
        <View style={styles.headRow}>
          <Text style={styles.title}>Skincare History</Text>
          <Text style={styles.sub}>{photoDays} {photoDays === 1 ? 'day' : 'days'} captured</Text>
        </View>

        {/* Streak stats, Strava style */}
        <FadeIn style={styles.statsCard}>
          <View style={styles.statMain}>
            <View style={styles.flame}>
              <SymbolView name={FLAME} size={26} tintColor="#FF8A3D" fallback={null} />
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

        {/* Horizontal day strip: square calendar button, then the last 30 days */}
        <ScrollView
          ref={strip}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.stripScroll}
          contentContainerStyle={styles.strip}
          onContentSizeChange={() => strip.current?.scrollToEnd({ animated: false })}
        >
          <Pressable
            onPress={() => setShowCalendar((v) => !v)}
            style={[styles.tile, styles.calTile, showCalendar && styles.calTileOn]}
            accessibilityRole="button"
            accessibilityLabel={showCalendar ? 'Hide calendar' : 'Show calendar'}
          >
            <SymbolView name="calendar" size={22} tintColor={showCalendar ? '#fff' : colors.rose} fallback={null} />
            <Text style={[styles.calText, showCalendar && { color: '#fff' }]}>{showCalendar ? 'Hide' : 'All'}</Text>
          </Pressable>
          {stripKeys.map((key) => {
            const e = days.get(key);
            const isToday = key === t;
            const d = fromKey(key);
            return (
              <Pressable
                key={key}
                onPress={() => (e ? onOpen(e) : isToday ? onCapture() : undefined)}
                disabled={!e && !isToday}
                style={styles.tileWrap}
                accessibilityLabel={`${formatDate(key)}${e?.photoUri ? ', photo' : ''}`}
              >
                <View style={[styles.tile, inStreak.has(key) && styles.tileStreak, isToday && styles.tileToday]}>
                  {e?.photoUri ? (
                    <Image source={{ uri: e.photoUri }} style={StyleSheet.absoluteFill} />
                  ) : isToday ? (
                    <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={22} tintColor={colors.rose} fallback={<Text style={styles.tilePlus}>+</Text>} />
                  ) : (
                    <Text style={styles.tileNum}>{d.getDate()}</Text>
                  )}
                  {e?.photoUri && <Text style={styles.tileNumOnPhoto}>{d.getDate()}</Text>}
                </View>
                <Text style={[styles.tileDay, isToday && { color: colors.rose }]}>{isToday ? 'Today' : SHORT_DAY[d.getDay()]}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {showCalendar &&
          months(entries).map((m) => <Month key={toKey(m)} start={m} days={days} onOpen={onOpen} onCapture={onCapture} />)}

        {/* Today */}
        {todayPhoto && todayEntry ? (
          <FadeIn delay={80}>
            <PressableScale style={styles.today} scaleTo={0.98} onPress={() => onOpen(todayEntry)}>
              <Image source={{ uri: todayPhoto }} style={styles.todayImg} />
              <View style={styles.todayBadge}>
                <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={14} tintColor="#fff" fallback={null} />
                <Text style={styles.todayBadgeText}>Today</Text>
              </View>
            </PressableScale>
          </FadeIn>
        ) : null}

        {/* Progress */}
        {first && latest && first.id !== latest.id && (
          <FadeIn delay={120} style={styles.compare}>
            <Text style={styles.sectionTitle}>Progress · {daysBetween(first.date, latest.date)} days</Text>
            <View style={styles.compareRow}>
              {[first, latest].map((e, i) => (
                <Pressable key={e.id} style={{ flex: 1 }} onPress={() => onOpen(e)}>
                  <Image source={{ uri: e.photoUri }} style={styles.compareImg} />
                  <Text style={styles.compareLabel}>
                    {i === 0 ? 'Day 1' : 'Latest'} · {formatDate(e.date)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </FadeIn>
        )}

        {/* Timeline: every day you logged, newest first, with the products you used */}
        {entries.length > 0 && <Text style={[styles.sectionTitle, { marginTop: 8 }]}>Timeline</Text>}
        {[...days.values()]
          .sort((a, b) => b.date.localeCompare(a.date))
          .map((e, idx) => {
            const dayProducts = [...new Set(entries.filter((x) => x.date === e.date).flatMap((x) => x.productIds))]
              .map((id) => ({ id, p: findProduct(id, customProducts) }))
              .filter((x) => !!x.p);
            const note = entries.find((x) => x.date === e.date && x.note)?.note;
            const row = (
              <Pressable onPress={() => onOpen(e)} style={({ pressed }) => [styles.tl, pressed && { opacity: 0.8 }]}>
                <View style={styles.tlRail}>
                  <View style={[styles.tlDot, inStreak.has(e.date) && styles.tlDotStreak]} />
                  <View style={styles.tlLine} />
                </View>
                <View style={styles.tlCard}>
                  <View style={styles.tlHead}>
                    {e.photoUri ? (
                      <Image source={{ uri: e.photoUri }} style={styles.tlPhoto} />
                    ) : (
                      <View style={[styles.tlPhoto, styles.tlNoPhoto]}>
                        <SymbolView name={{ ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' }} size={22} tintColor={colors.muted} fallback={null} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.tlDate}>{e.date === t ? 'Today' : formatDate(e.date)}</Text>
                      <View style={styles.tlMetaRow}>
                        <Text style={styles.tlMeta}>
                          {dayProducts.length > 0
                            ? `${dayProducts.length} product${dayProducts.length === 1 ? '' : 's'}`
                            : 'No products logged'}
                        </Text>
                        {inStreak.has(e.date) && (
                          <View style={styles.tlStreak}>
                            <SymbolView name={FLAME} size={11} tintColor={colors.rose} fallback={null} />
                            <Text style={styles.tlStreakText}>streak</Text>
                          </View>
                        )}
                      </View>
                      {note ? <Text style={styles.tlNote} numberOfLines={2}>{note}</Text> : null}
                    </View>
                  </View>
                  {dayProducts.map(({ id, p }) => (
                    <View key={id} style={styles.tlProduct}>
                      <ProductThumb category={p!.category} size={30} />
                      <Text style={styles.tlProductName} numberOfLines={1}>
                        <Text style={styles.tlBrand}>{p!.brand} </Text>
                        {p!.name}
                      </Text>
                    </View>
                  ))}
                </View>
              </Pressable>
            );
            return idx < 10 ? (
              <FadeIn key={e.date} delay={Math.min(160 + idx * 50, 400)}>
                {row}
              </FadeIn>
            ) : (
              <View key={e.date}>{row}</View>
            );
          })}
      </ScrollView>


      {/* Record button, like Strava's: pinned just above the tab bar */}
      {!todayPhoto && (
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
}: {
  start: Date;
  days: Map<string, JournalEntry>;
  onOpen: (e: JournalEntry) => void;
  onCapture: () => void;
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
                disabled={future || (!e && !isToday)}
                onPress={() => (e ? onOpen(e) : onCapture())}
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
  title: { fontSize: 30, fontWeight: '800', color: colors.ink },
  sub: { color: colors.muted, fontSize: 14, marginTop: 2 },

  statsCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.inverse, borderRadius: radius + 4,
    paddingVertical: 18, paddingHorizontal: 18, marginBottom: 18, borderCurve: 'continuous',
  },
  statMain: { flex: 1.4, flexDirection: 'row', alignItems: 'center', gap: 10 },
  flame: {
    width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,138,61,0.18)',
  },
  statBig: { color: '#fff', fontSize: 34, fontWeight: '900', fontVariant: ['tabular-nums'], lineHeight: 38 },
  stat: { flex: 1, alignItems: 'center' },
  statVal: { color: '#fff', fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 12, fontWeight: '600' },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', backgroundColor: 'rgba(255,255,255,0.25)' },

  // Bleeds to the screen edges so tiles scroll edge-to-edge, but rests aligned with the content.
  strip: { gap: 8, paddingBottom: 4, paddingHorizontal: 20 },
  stripScroll: { marginHorizontal: -20, marginBottom: 20 },
  tileWrap: { alignItems: 'center' },
  tile: {
    width: 64, height: 64, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.line,
  },
  tileStreak: { borderColor: colors.rose },
  tileToday: { borderColor: colors.rose, borderStyle: 'dashed' },
  tileNum: { color: colors.muted, fontSize: 16, fontWeight: '700' },
  tilePlus: { color: colors.rose, fontSize: 26, fontWeight: '300' },
  tileNumOnPhoto: {
    position: 'absolute', bottom: 3, left: 6, color: '#fff', fontWeight: '800', fontSize: 12,
    textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3,
  },
  tileDay: { color: colors.muted, fontSize: 11, fontWeight: '600', marginTop: 4 },
  calTile: { backgroundColor: colors.roseSoft, borderColor: colors.roseSoft, gap: 2 },
  calTileOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  calText: { color: colors.rose, fontSize: 11, fontWeight: '800' },

  tl: { flexDirection: 'row', gap: 12 },
  tlRail: { width: 14, alignItems: 'center' },
  tlDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.line, marginTop: 22 },
  tlDotStreak: { backgroundColor: colors.rose },
  tlLine: { flex: 1, width: 2, backgroundColor: colors.line, marginTop: 4 },
  tlCard: {
    flex: 1, backgroundColor: colors.card, borderRadius: radius, borderCurve: 'continuous', padding: 14, marginBottom: 10, gap: 10,
    borderWidth: 1, borderColor: colors.line,
  },
  tlHead: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  tlPhoto: { width: 52, height: 52, borderRadius: 12, backgroundColor: colors.line },
  tlNoPhoto: { alignItems: 'center', justifyContent: 'center' },
  tlDate: { fontSize: 15, fontWeight: '800', color: colors.ink },
  tlMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  tlMeta: { fontSize: 12, color: colors.muted },
  tlStreak: {
    flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: colors.roseSoft,
    borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2,
  },
  tlStreakText: { fontSize: 11, fontWeight: '700', color: colors.rose },
  tlNote: { fontSize: 13, color: colors.ink, marginTop: 4, lineHeight: 18 },
  tlProduct: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tlProductName: { flex: 1, fontSize: 14, color: colors.ink },
  tlBrand: { color: colors.muted, fontWeight: '600' },
  recordBar: { position: 'absolute', left: 20, right: 20 },
  record: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.rose,
    borderRadius: 999, paddingVertical: 16,
    shadowColor: colors.rose, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  recordStreak: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.22)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  recordStreakText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  recordDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
  recordText: { color: '#fff', fontSize: 17, fontWeight: '800' },

  today: { borderRadius: radius + 4, overflow: 'hidden', aspectRatio: 3 / 4, marginBottom: 24, backgroundColor: colors.line },
  todayImg: { width: '100%', height: '100%' },
  todayBadge: {
    position: 'absolute', top: 12, left: 12, backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 5,
  },
  todayBadgeText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  todayEmpty: {
    aspectRatio: undefined, paddingVertical: 36, paddingHorizontal: 24, alignItems: 'center',
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line,
  },
  shutter: {
    width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: colors.ink,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  shutterInner: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.rose },
  todayTitle: { fontSize: 20, fontWeight: '800', color: colors.ink },
  todaySub: { color: colors.muted, textAlign: 'center', marginTop: 6, lineHeight: 20 },

  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.ink, marginBottom: 10 },
  compare: { marginBottom: 24 },
  compareRow: { flexDirection: 'row', gap: 8 },
  compareImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: colors.line },
  compareLabel: { color: colors.muted, fontSize: 12, fontWeight: '600', marginTop: 6 },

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
    position: 'absolute', bottom: 3, left: 5, color: '#fff', fontWeight: '800', fontSize: 12,
    textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3,
  },
  noteDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.rose, marginTop: 3 },
}));
