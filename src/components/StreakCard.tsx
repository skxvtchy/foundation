import { SymbolView } from 'expo-symbols';
import { Platform, Text, View } from 'react-native';
import { addDays, fromKey, today } from '../dates';
import { weekStart, weekStreak } from '../stats';
import { createStyles, useTheme } from '../theme';
import { cardRadius } from './ProfileCards';

/** iOS has a solid flame the number fits inside; elsewhere it's an outline, so the number goes under it. */
const INSIDE = Platform.OS === 'ios';

/** Weeks in a row with something logged, beside this month as dots: filled = logged, ringed = today. */
export function StreakCard({ dates }: { dates: string[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const logged = new Set(dates);
  const weeks = weekStreak(dates);
  const t = today();
  const month = t.slice(0, 7);
  const first = weekStart(`${month}-01`);
  const rows = Array.from({ length: 6 }, (_, r) => Array.from({ length: 7 }, (_, d) => addDays(first, r * 7 + d))).filter((r) => r.some((k) => k.startsWith(month)));
  const inMonth = [...logged].filter((k) => k.startsWith(month)).length;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>Streak</Text>
      <View style={styles.row}>
        <View style={styles.flame} accessible accessibilityLabel={`${weeks} week streak`}>
          <View style={styles.icon}>
            <SymbolView name={{ ios: 'flame.fill', android: 'local_fire_department', web: 'local_fire_department' }} size={72} tintColor={weeks ? colors.rose : colors.control} fallback={null} />
            <Text style={[styles.count, !weeks && styles.off, INSIDE && styles.inside]}>{weeks}</Text>
          </View>
          <Text style={[styles.unit, !weeks && styles.off]}>{weeks === 1 ? 'Week' : 'Weeks'}</Text>
        </View>
        <View style={styles.month} accessible accessibilityLabel={`${inMonth} day${inMonth === 1 ? '' : 's'} logged in ${fromKey(t).toLocaleDateString(undefined, { month: 'long' })}`}>
          {rows.map((r) => (
            <View key={r[0]} style={styles.week}>
              {r.map((k) => (
                <View
                  key={k}
                  style={[styles.dot, !k.startsWith(month) ? styles.blank : logged.has(k) ? styles.on : k > t ? styles.ahead : null, k === t && styles.today]}
                />
              ))}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  card: { marginHorizontal: 16, marginTop: 14, padding: 16, backgroundColor: colors.card, borderRadius: cardRadius, borderCurve: 'continuous' },
  title: { fontSize: 16, fontWeight: '700', color: colors.ink },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  flame: { alignItems: 'center', minWidth: 96 },
  count: { fontSize: 26, lineHeight: 30, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'], marginTop: 4 },
  icon: { alignItems: 'center' },
  inside: { position: 'absolute', bottom: 8, fontSize: 22, lineHeight: 26, color: '#fff' },
  unit: { fontSize: 16, fontWeight: '600', color: colors.ink },
  off: { color: colors.muted },
  month: { gap: 8 },
  week: { flexDirection: 'row', gap: 8 },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.line },
  on: { backgroundColor: colors.rose },
  ahead: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line },
  blank: { backgroundColor: 'transparent' },
  today: { borderWidth: 2, borderColor: colors.ink },
}));
