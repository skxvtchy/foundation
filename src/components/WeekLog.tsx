import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { addDays, fromKey, today } from '../dates';
import { EntryKind, kindOf } from '../entryKind';
import { skinScoreOn } from '../skinScore';
import { loggedDays, photoDays, weeklyLogged } from '../stats';
import { createStyles } from '../theme';
import { JournalEntry } from '../useAppData';

const WEEKS = 12;
const H = 96;
/** Room above and below the line so its dots aren't cut off. */
const PAD = 8;
const LINE = 2;
/** Slices of shading drawn under each piece of the line. */
const SLICES = 6;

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
      <Text style={styles.title}>{picked === WEEKS - 1 ? 'This week' : `${short(start)} – ${short(end)}`}</Text>
      <View style={styles.stats}>
        {stats.map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <Text style={styles.statLabel}>{label}</Text>
            <Text style={styles.statValue}>{value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.caption}>{posts ? 'Days posted' : 'Days logged'}, past 12 weeks</Text>
      <Chart weeks={weeks} picked={picked} onPick={setPicked} />
    </View>
  );
}

function Chart({ weeks, picked, onPick }: { weeks: { start: string; count: number }[]; picked: number; onPick: (i: number) => void }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const step = width / weeks.length;
  const pts = weeks.map((w, i) => ({ x: step * (i + 0.5), y: PAD + (1 - w.count / 7) * (H - PAD * 2) }));
  const month = (key: string) => fromKey(key).toLocaleDateString(undefined, { month: 'short' });
  return (
    <View style={styles.chartRow}>
      <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.chart}>
          {width > 0 && (
            <>
              {pts.slice(1).map((p, i) => {
                const a = pts[i];
                const w = (p.x - a.x) / SLICES;
                return Array.from({ length: SLICES }, (_, s) => {
                  const y = a.y + ((p.y - a.y) * (s + 0.5)) / SLICES;
                  return <View key={`${i}-${s}`} style={[styles.shade, { left: a.x + w * s, width: w + 0.5, top: y, height: H - PAD - y }]} />;
                });
              })}
              {[0, 0.5, 1].map((f) => <View key={f} style={[styles.grid, { top: PAD + f * (H - PAD * 2) }]} />)}
              <View style={[styles.marker, { left: pts[picked].x - 0.5 }]} />
              {pts.slice(1).map((p, i) => {
                // A thin bar from the previous point, turned to meet this one.
                const a = pts[i];
                const len = Math.hypot(p.x - a.x, p.y - a.y);
                return (
                  <View
                    key={i}
                    style={[styles.line, {
                      width: len + 1, left: (a.x + p.x) / 2 - len / 2, top: (a.y + p.y) / 2 - LINE / 2,
                      transform: [{ rotate: `${Math.atan2(p.y - a.y, p.x - a.x)}rad` }],
                    }]}
                  />
                );
              })}
              {pts.map((p, i) => {
                const r = i === picked ? 6 : 4;
                return <View key={i} style={[styles.dot, i === picked && styles.dotOn, { width: r * 2, height: r * 2, borderRadius: r, left: p.x - r, top: p.y - r }]} />;
              })}
            </>
          )}
          {/* Each week's column is the tap area */}
          <View style={styles.columns}>
            {weeks.map((w, i) => (
              <Pressable
                key={w.start}
                style={{ flex: 1 }}
                onPress={() => onPick(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: i === picked }}
                accessibilityLabel={`Week of ${short(w.start)}, ${w.count} day${w.count === 1 ? '' : 's'}`}
              />
            ))}
          </View>
        </View>
        <View style={styles.months}>
          {weeks.map((w, i) => (
            <View key={w.start} style={{ flex: 1 }}>
              {i > 0 && month(w.start) !== month(weeks[i - 1].start) && <Text style={styles.axis} numberOfLines={1}>{month(w.start)}</Text>}
            </View>
          ))}
        </View>
      </View>
      <View style={styles.scale}>
        <Text style={styles.axis}>7</Text>
        <Text style={styles.axis}>0</Text>
      </View>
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
  caption: { fontSize: 12, color: colors.muted, marginTop: 22, marginBottom: 8 },
  chartRow: { flexDirection: 'row', gap: 8 },
  chart: { height: H },
  shade: { position: 'absolute', backgroundColor: colors.roseSoft },
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.separator },
  marker: { position: 'absolute', top: 0, bottom: PAD, width: 1, backgroundColor: colors.rose },
  line: { position: 'absolute', height: LINE, borderRadius: 1, backgroundColor: colors.rose },
  dot: { position: 'absolute', borderWidth: 2, borderColor: colors.rose, backgroundColor: colors.bg },
  dotOn: { backgroundColor: colors.rose },
  columns: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' },
  months: { flexDirection: 'row', height: 18, marginTop: 4 },
  axis: { fontSize: 11, color: colors.muted, width: 40 },
  scale: { width: 10, height: H, justifyContent: 'space-between' },
}));
