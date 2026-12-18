import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import { ReminderPermission, getReminderPermission, remindersSupported, requestReminderPermission } from '../reminders';
import { radius, createStyles } from '../theme';

type Props = { on: boolean; onChange: (on: boolean) => void };

/** Turns expiry push reminders on or off, asking for notification permission when needed. */
export function ReminderToggle({ on, onChange }: Props) {
  const styles = useStyles();
  const [permission, setPermission] = useState<ReminderPermission | null>(null);

  useEffect(() => {
    getReminderPermission().then(setPermission).catch(() => setPermission('denied'));
  }, []);

  if (!remindersSupported || permission === null) return null;

  const turnOn = async () => {
    const p = permission === 'granted' ? 'granted' : await requestReminderPermission();
    setPermission(p);
    if (p === 'granted') onChange(true);
  };

  if (on && permission === 'granted') {
    return (
      <View style={styles.row}>
        <Text style={styles.rowText}>🔔 Reminders on: a heads-up before each product expires, and on the day.</Text>
        <Pressable onPress={() => onChange(false)} hitSlop={8} accessibilityRole="button">
          <Text style={styles.link}>Turn off</Text>
        </Pressable>
      </View>
    );
  }

  const blocked = permission === 'denied';
  return (
    <View style={styles.card}>
      <Text style={styles.title}>🔔 Remind me before things expire</Text>
      <Text style={styles.sub}>
        {blocked
          ? 'Notifications are off for Baddies. Turn them on in Settings to get expiry reminders.'
          : 'We’ll send a heads-up before a product expires, so you can replace it in time.'}
      </Text>
      <Pressable
        style={styles.btn}
        onPress={blocked ? () => Linking.openSettings() : turnOn}
        accessibilityRole="button"
      >
        <Text style={styles.btnText}>{blocked ? 'Open Settings' : 'Turn on reminders'}</Text>
      </Pressable>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  card: { backgroundColor: colors.roseSoft, borderRadius: radius, padding: 14, marginBottom: 16 },
  title: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 4 },
  btn: { alignSelf: 'flex-start', marginTop: 10, backgroundColor: colors.rose, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 },
  rowText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18 },
  link: { color: colors.rose, fontWeight: '700', fontSize: 13 },
}));
