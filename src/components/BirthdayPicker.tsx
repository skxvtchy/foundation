import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { createStyles } from '../theme';
import { BIRTHDAY_MIN, BirthdayPickerProps, birthdayMax } from './BirthdayPicker.types';

/** Android and web: month / day / year boxes (iOS uses the native wheel, BirthdayPicker.ios.tsx). */
export function BirthdayPicker({ value, onChange }: BirthdayPickerProps) {
  const styles = useStyles();
  const [parts, setParts] = useState({
    m: String(value.getMonth() + 1),
    d: String(value.getDate()),
    y: String(value.getFullYear()),
  });
  const update = (key: 'm' | 'd' | 'y', text: string) => {
    const next = { ...parts, [key]: text.replace(/\D/g, '') };
    setParts(next);
    const m = Number(next.m), d = Number(next.d), y = Number(next.y);
    const date = new Date(y, m - 1, d);
    // Only report real dates in range (e.g. not 31 Feb).
    if (next.y.length === 4 && date.getMonth() === m - 1 && date >= BIRTHDAY_MIN && date <= birthdayMax()) onChange(date);
  };
  return (
    <View style={styles.row}>
      <Field label="Month" value={parts.m} max={2} onChange={(t) => update('m', t)} />
      <Field label="Day" value={parts.d} max={2} onChange={(t) => update('d', t)} />
      <Field label="Year" value={parts.y} max={4} onChange={(t) => update('y', t)} wide />
    </View>
  );
}

function Field({ label, value, max, onChange, wide }: { label: string; value: string; max: number; onChange: (t: string) => void; wide?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.field, wide && styles.wide]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput value={value} onChangeText={onChange} keyboardType="number-pad" maxLength={max} style={styles.input} accessibilityLabel={label} />
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  row: { flexDirection: 'row', gap: 12, marginTop: 8 },
  field: { flex: 1 },
  wide: { flex: 1.4 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: 1.5, borderColor: colors.line, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 14,
    fontSize: 20, fontWeight: '600', color: colors.ink, textAlign: 'center', backgroundColor: colors.card,
  },
}));
