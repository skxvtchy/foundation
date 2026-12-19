import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { BottomSheet } from './BottomSheet';
import { PressableScale } from './Motion';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fromKey, toKey, today } from '../dates';
import { createStyles, useTheme } from '../theme';

const WEEK = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** A month calendar in a bottom sheet for picking a day (today or earlier). */
export function DatePickerSheet({
  visible, value, onPick, onClose,
}: { visible: boolean; value: string; onPick: (date: string) => void; onClose: () => void }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const t = today();
  const [month, setMonth] = useState(() => {
    const d = fromKey(value);
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const now = fromKey(t);
  const atLatest = month.getFullYear() === now.getFullYear() && month.getMonth() === now.getMonth();
  const daysIn = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (string | null)[] = [
    ...Array<null>(month.getDay()).fill(null),
    ...Array.from({ length: daysIn }, (_, i) => toKey(new Date(month.getFullYear(), month.getMonth(), i + 1))),
  ];
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <BottomSheet visible={visible} onClose={onClose} style={{ paddingBottom: insets.bottom + 16 }}>
        <View style={styles.head}>
          <Pressable onPress={() => shift(-1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous month">
            <SymbolView name={{ ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' }} size={16} weight="semibold" tintColor={colors.ink} />
          </Pressable>
          <Text style={styles.month}>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</Text>
          <Pressable onPress={() => shift(1)} disabled={atLatest} hitSlop={10} style={atLatest && { opacity: 0.25 }} accessibilityRole="button" accessibilityLabel="Next month">
            <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} weight="semibold" tintColor={colors.ink} />
          </Pressable>
        </View>
        <View style={styles.grid}>
          {WEEK.map((w, i) => (
            <Text key={i} style={styles.week}>{w}</Text>
          ))}
          {cells.map((k, i) => {
            if (!k) return <View key={`e${i}`} style={styles.cell} />;
            const future = k > t;
            const on = k === value;
            return (
              <Pressable key={k} style={styles.cell} disabled={future} onPress={() => onPick(k)} accessibilityRole="button" accessibilityState={{ selected: on, disabled: future }}>
                <View style={[styles.day, on && styles.dayOn, k === t && !on && styles.dayToday]}>
                  <Text style={[styles.dayText, on && { color: '#fff' }, future && { color: colors.tertiary }]}>{fromKey(k).getDate()}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
        <PressableScale onPress={() => onPick(t)} style={styles.todayBtn} accessibilityRole="button">
          <Text style={styles.todayText}>Today</Text>
        </PressableScale>
    </BottomSheet>
  );
}

const useStyles = createStyles((colors) => ({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, marginBottom: 10 },
  month: { fontSize: 17, fontWeight: '600', color: colors.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  week: { width: '14.2857%', textAlign: 'center', fontSize: 12, color: colors.muted, paddingVertical: 6 },
  cell: { width: '14.2857%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: colors.rose },
  dayToday: { borderWidth: 1.5, borderColor: colors.rose },
  dayText: { fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  // A big pill, easy to hit with a thumb.
  todayBtn: { alignSelf: 'stretch', marginTop: 14, paddingVertical: 15, borderRadius: 999, backgroundColor: colors.roseSoft, alignItems: 'center' },
  todayText: { fontSize: 17, fontWeight: '600', color: colors.rose },
}));
