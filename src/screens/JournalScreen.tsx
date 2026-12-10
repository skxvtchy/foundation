import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { addDays, daysBetween, formatDate, fromKey, toKey, today } from '../dates';
import { colors, radius } from '../theme';
import { JournalEntry } from '../useAppData';

type Props = {
  entries: JournalEntry[];
  onCapture: () => void; // take today's photo
  onOpen: (entry: JournalEntry) => void;
};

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

export function JournalScreen({ entries, onCapture, onOpen }: Props) {
  const days = byDay(entries);
  const todayEntry = days.get(today());
  const todayPhoto = todayEntry?.photoUri;
  const real = entries.filter((e) => e.photoUri && !e.lookId);
  const first = real[real.length - 1];
  const latest = real[0];
  const run = streak(days);
  const photoDays = [...days.values()].filter((e) => e.photoUri).length;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      <View style={styles.headRow}>
        <View>
          <Text style={styles.title}>Skin diary</Text>
          <Text style={styles.sub}>
            {photoDays} {photoDays === 1 ? 'day' : 'days'} captured
          </Text>
        </View>
        <View style={styles.streak}>
          <Text style={styles.streakN}>{run}</Text>
          <Text style={styles.streakLabel}>day streak</Text>
        </View>
      </View>

      {/* Today */}
      {todayPhoto && todayEntry ? (
        <Pressable style={styles.today} onPress={() => onOpen(todayEntry)}>
          <Image source={{ uri: todayPhoto }} style={styles.todayImg} />
          <View style={styles.todayBadge}>
            <Text style={styles.todayBadgeText}>Today ✓</Text>
          </View>
        </Pressable>
      ) : (
        <Pressable style={[styles.today, styles.todayEmpty]} onPress={onCapture} accessibilityRole="button">
          <View style={styles.shutter}>
            <View style={styles.shutterInner} />
          </View>
          <Text style={styles.todayTitle}>Take today’s photo</Text>
          <Text style={styles.todaySub}>Same spot, same light, every day. Watch your skin change.</Text>
        </Pressable>
      )}

      {/* Progress */}
      {first && latest && first.id !== latest.id && (
        <View style={styles.compare}>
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
        </View>
      )}

      {/* Calendar */}
      {months(entries).map((m) => (
        <Month key={toKey(m)} start={m} days={days} onOpen={onOpen} onCapture={onCapture} />
      ))}
    </ScrollView>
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

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 40 },
  headRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink },
  sub: { color: colors.muted, fontSize: 14, marginTop: 2 },
  streak: { alignItems: 'center', backgroundColor: colors.ink, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8 },
  streakN: { color: '#fff', fontSize: 22, fontWeight: '800' },
  streakLabel: { color: '#fff', opacity: 0.7, fontSize: 11, fontWeight: '600' },

  today: { borderRadius: radius + 4, overflow: 'hidden', aspectRatio: 3 / 4, marginBottom: 24, backgroundColor: colors.line },
  todayImg: { width: '100%', height: '100%' },
  todayBadge: {
    position: 'absolute', top: 12, left: 12, backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6,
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
});
