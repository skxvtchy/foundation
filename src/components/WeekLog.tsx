import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { addDays, fromKey } from '../dates';
import { EntryKind } from '../entryKind';
import { weeklyLogged } from '../stats';
import { createStyles, useTheme } from '../theme';
import { cardRadius } from './ProfileCards';
import { OutlineButton } from './ProfileLayout';

/** One logged day or post, whoever's it is. */
export type Log = { date: string; kind: EntryKind; photo: boolean };

const WEEKS = 12;
const H = 150;
/** Room above and below the line so its dots and halo aren't cut off. */
const PAD = 12;
const BASE = H - PAD;
const LINE = 3;
/** Strips that fade the shading out towards the bottom. */
const FADE = 23; // whole-pixel strips (138 / 23), so no seams show

const LABEL: Record<EntryKind, string> = { skincare: 'Skincare', makeup: 'Makeup' };
const short = (key: string) => fromKey(key).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

type Props = {
  logs: Log[];
  /** A third number for the picked week, beside Days and Photos. */
  extra: (kind: EntryKind, start: string, end: string) => [label: string, value: string];
  onSeeMore?: () => void;
};

/** Like a training log: Skincare or Makeup, one week's numbers, and the days logged over 12 weeks. Tap a week to see it. */
export function WeekLog({ logs, extra, onSeeMore }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [chosen, setKind] = useState<EntryKind | null>(null);
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(WEEKS - 1);

  // Starts on whichever kind there is, until you pick one.
  const kind = chosen ?? (logs.length > 0 && logs.every((l) => l.kind === 'makeup') ? 'makeup' : 'skincare');
  const mine = logs.filter((l) => l.kind === kind);
  const weeks = weeklyLogged(mine, WEEKS);
  const { start, count } = weeks[picked];
  const end = addDays(start, 6);
  const photos = mine.filter((l) => l.photo && l.date >= start && l.date <= end).length;
  const stats: [label: string, value: string][] = [['Days', String(count)], ['Photos', String(photos)], extra(kind, start, end)];

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>{picked === WEEKS - 1 ? 'This week' : `${short(start)} - ${short(end)}, ${fromKey(end).getFullYear()}`}</Text>
        <Pressable style={styles.kind} hitSlop={10} onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Showing ${LABEL[kind]}`}>
          <KindIcon kind={kind} />
          <Text style={styles.kindText}>{LABEL[kind]}</Text>
          <SymbolView name={{ ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' }} size={14} weight="semibold" tintColor={colors.ink} fallback={null} />
        </Pressable>
        {open && (
          <View style={styles.menu}>
            {(['skincare', 'makeup'] as const).map((k) => (
              <Pressable
                key={k}
                style={({ pressed }) => [styles.menuRow, pressed && { backgroundColor: colors.fill }]}
                onPress={() => {
                  setKind(k);
                  setOpen(false);
                }}
                accessibilityRole="menuitem"
                accessibilityState={{ selected: k === kind }}
              >
                <KindIcon kind={k} />
                <Text style={[styles.menuText, k === kind && styles.menuTextOn]}>{LABEL[k]}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      <View style={styles.stats}>
        {stats.map(([label, value]) => (
          <View key={label}>
            <Text style={styles.statLabel}>{label}</Text>
            <Text style={styles.statValue}>{value}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.caption}>Past 12 weeks</Text>
      <Chart weeks={weeks} picked={picked} onPick={setPicked} />
      {onSeeMore && <OutlineButton label="See more of your progress" onPress={onSeeMore} style={styles.more} />}
    </View>
  );
}

function KindIcon({ kind }: { kind: EntryKind }) {
  const { colors } = useTheme();
  return (
    <SymbolView
      name={kind === 'skincare' ? { ios: 'drop', android: 'water_drop', web: 'water_drop' } : { ios: 'paintbrush.pointed', android: 'brush', web: 'brush' }}
      size={17}
      tintColor={colors.ink}
      fallback={null}
    />
  );
}

function Chart({ weeks, picked, onPick }: { weeks: { start: string; count: number }[]; picked: number; onPick: (i: number) => void }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  // The first and last dots sit on the ends of the grid lines.
  const step = width / (weeks.length - 1);
  const pts = weeks.map((w, i) => ({ x: step * i, y: PAD + (1 - w.count / 7) * (BASE - PAD) }));
  const month = (key: string) => fromKey(key).toLocaleDateString(undefined, { month: 'short' });
  return (
    <View style={styles.chartRow}>
      <View style={{ flex: 1 }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <View style={styles.chart}>
          {width > 0 && (
            <>
              {pts.slice(1).map((p, i) => {
                const a = pts[i];
                if (a.y === BASE && p.y === BASE) return null;
                // A big square turned so its top edge lies along the line, clipped to this week's column.
                const angle = Math.atan2(p.y - a.y, step);
                const size = 2 * (step + H);
                const cx = step / 2 - Math.sin(angle) * (size / 2);
                const cy = (a.y + p.y) / 2 + Math.cos(angle) * (size / 2);
                return (
                  <View key={i} style={[styles.clip, { left: a.x, width: step }]}>
                    <View style={[styles.shade, { width: size, height: size, left: cx - size / 2, top: cy - size / 2, transform: [{ rotate: `${angle}rad` }] }]} />
                  </View>
                );
              })}
              {Array.from({ length: FADE }, (_, i) => (
                <View key={i} style={[styles.fade, { top: (BASE / FADE) * i, height: BASE / FADE, opacity: i / FADE }]} />
              ))}
              {[0, 0.5, 1].map((f) => <View key={f} style={[styles.grid, { top: PAD + f * (BASE - PAD) }]} />)}
              <View style={[styles.marker, { left: pts[picked].x - 1 }]} />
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
              <View style={[styles.halo, { left: pts[picked].x - 12, top: pts[picked].y - 12 }]} />
              {pts.map((p, i) => <View key={i} style={[styles.dot, i === picked && styles.dotOn, { left: p.x - 5, top: p.y - 5 }]} />)}
              {/* Each week's column, centred on its dot, is the tap area */}
              <View style={[styles.columns, { left: -step / 2, right: -step / 2 }]}>
                {weeks.map((w, i) => (
                  <Pressable
                    key={w.start}
                    style={{ flex: 1 }}
                    onPress={() => onPick(i)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: i === picked }}
                    accessibilityLabel={`Week of ${short(w.start)}, ${w.count} day${w.count === 1 ? '' : 's'} logged`}
                  />
                ))}
              </View>
            </>
          )}
        </View>
        <View style={styles.months}>
          {width > 0 && weeks.map((w, i) =>
            i > 0 && i < weeks.length - 1 && month(w.start) !== month(weeks[i - 1].start) ? (
              <Text key={w.start} style={[styles.month, { left: step * i - 24 }]} numberOfLines={1}>{month(w.start)}</Text>
            ) : null,
          )}
        </View>
      </View>
      <View style={styles.scale}>
        <Text style={styles.axis}>7 days</Text>
        <Text style={styles.axis}>0 days</Text>
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  card: { marginHorizontal: 16, padding: 16, backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, zIndex: 2 },
  title: { flexShrink: 1, fontSize: 18, fontWeight: '700', letterSpacing: -0.3, color: colors.ink },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  kindText: { fontSize: 15, fontWeight: '600', color: colors.ink },
  menu: {
    position: 'absolute', top: 32, right: 0, width: 168, padding: 6, backgroundColor: colors.card, borderRadius: 16, borderCurve: 'continuous',
    borderWidth: 1, borderColor: colors.line, boxShadow: '0 8px 24px rgba(0,0,0,0.14)',
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, borderRadius: 11 },
  menuText: { fontSize: 15, color: colors.ink },
  menuTextOn: { fontWeight: '600', color: colors.rose },
  stats: { flexDirection: 'row', gap: 28, marginTop: 16 },
  statLabel: { fontSize: 13, color: colors.muted },
  statValue: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, color: colors.ink, fontVariant: ['tabular-nums'], marginTop: 3 },
  caption: { fontSize: 13, color: colors.ink, marginTop: 24, marginBottom: 6 },
  chartRow: { flexDirection: 'row', gap: 16, paddingLeft: 5 },
  chart: { height: H },
  clip: { position: 'absolute', top: 0, height: BASE, overflow: 'hidden' },
  shade: { position: 'absolute', backgroundColor: colors.chart },
  fade: { position: 'absolute', left: 0, right: 0, backgroundColor: colors.card },
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.separator },
  marker: { position: 'absolute', top: PAD, height: BASE - PAD, width: 2, backgroundColor: colors.ink },
  line: { position: 'absolute', height: LINE, borderRadius: LINE / 2, backgroundColor: colors.rose },
  halo: { position: 'absolute', width: 24, height: 24, borderRadius: 12, backgroundColor: colors.rose, opacity: 0.25 },
  dot: { position: 'absolute', width: 10, height: 10, borderRadius: 5, borderWidth: 2.5, borderColor: colors.rose, backgroundColor: colors.card },
  dotOn: { backgroundColor: colors.rose },
  columns: { position: 'absolute', top: 0, bottom: 0, flexDirection: 'row' },
  months: { height: 18 },
  month: { position: 'absolute', width: 48, textAlign: 'center', fontSize: 12, textTransform: 'uppercase', color: colors.muted },
  axis: { fontSize: 12, lineHeight: 16, color: colors.muted },
  scale: { height: H, paddingVertical: PAD - 8, justifyContent: 'space-between' },
  more: { flex: 0, marginTop: 16 },
}));
