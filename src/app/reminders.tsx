import { PremiumOnly } from '../components/PremiumOnly';
import { router } from 'expo-router';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { PressableScale } from '../components/Motion';
import { Screen } from '../components/Screen';
import { remindersSupported, requestReminderPermission } from '../reminders';
import {
  RoutineReminder, RoutineReminderId, loadRoutineReminders, reminderTime, saveRoutineReminders,
} from '../routineReminders';
import { createStyles, radius, useTheme } from '../theme';

const ROWS: { id: RoutineReminderId; title: string; icon: SymbolViewProps['name'] }[] = [
  { id: 'morning', title: 'Morning routine', icon: { ios: 'sun.max', android: 'light_mode', web: 'light_mode' } },
  { id: 'night', title: 'Night routine', icon: { ios: 'moon', android: 'dark_mode', web: 'dark_mode' } },
  { id: 'weekly', title: 'Weekly photo', icon: { ios: 'camera.viewfinder', android: 'center_focus_strong', web: 'center_focus_strong' } },
];

/** Reminders: morning, night and weekly photo nudges, plus product expiry. */
function RemindersRouteInner() {
  const { colors } = useTheme();
  const styles = useStyles();
  const { remindersOn, setRemindersOn } = useApp();
  const [all, setAll] = useState<Record<RoutineReminderId, RoutineReminder> | null>(null);

  useEffect(() => {
    loadRoutineReminders().then(setAll);
  }, []);

  /** Asks for notification permission the first time something is switched on. */
  const allowed = async () => {
    if (!remindersSupported) return false;
    const p = await requestReminderPermission();
    if (p === 'granted') return true;
    Alert.alert('Notifications are off', 'Turn on notifications for Baddies in Settings to get reminders.', [
      { text: 'Not now', style: 'cancel' },
      { text: 'Open Settings', onPress: () => Linking.openSettings() },
    ]);
    return false;
  };

  const toggle = async (id: RoutineReminderId, on: boolean) => {
    if (!all || (on && !(await allowed()))) return;
    const next = { ...all, [id]: { ...all[id], on } };
    setAll(next);
    saveRoutineReminders(next).catch(() => {});
  };

  const toggleExpiry = async (on: boolean) => {
    if (on && !(await allowed())) return;
    setRemindersOn(on);
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const firstOn = all && ROWS.find((r) => all[r.id].on);

  return (
    <Screen>
      <View style={styles.bar}>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={18} tintColor={colors.ink} />
        </Pressable>
        <Text style={styles.barTitle}>Reminders</Text>
        <View style={{ width: 18 }} />
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.title}>When do you do your routine?</Text>
        <Text style={styles.sub}>We’ll send a quiet nudge. Nothing else.</Text>

        {ROWS.map((r) => (
          <View key={r.id} style={styles.row}>
            <View style={styles.icon}>
              <SymbolView name={r.icon} size={18} tintColor={colors.ink} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{r.title}</Text>
              <Text style={styles.rowTime}>{all ? reminderTime(all[r.id]) : ' '}</Text>
            </View>
            <Switch
              value={!!all?.[r.id].on}
              onValueChange={(v) => toggle(r.id, v)}
              trackColor={{ true: colors.good, false: colors.fill }}
              accessibilityLabel={r.title}
            />
          </View>
        ))}
        <View style={styles.row}>
          <View style={styles.icon}>
            <SymbolView name={{ ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' }} size={18} tintColor={colors.ink} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Expiry reminder</Text>
            <Text style={styles.rowTime}>Before an opened product expires</Text>
          </View>
          <Switch
            value={remindersOn}
            onValueChange={toggleExpiry}
            trackColor={{ true: colors.good, false: colors.fill }}
            accessibilityLabel="Expiry reminder"
          />
        </View>

        <Text style={styles.previewLabel}>What you’ll see</Text>
        <View style={styles.preview}>
          <View style={styles.previewIcon}>
            <Text style={styles.previewIconText}>B</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.previewHead}>
              <Text style={styles.previewApp}>Baddies</Text>
              <Text style={styles.previewTime}>{firstOn && all ? reminderTime(all[firstOn.id]).replace(/^\w+, /, '') : '7:30 am'}</Text>
            </View>
            <Text style={styles.previewBody}>
              {firstOn?.id === 'night'
                ? 'Night routine. Cleanse, treat, moisturise.'
                : firstOn?.id === 'weekly'
                  ? 'Weekly photo. Same light, same angle.'
                  : 'Morning routine. A few minutes for your skin.'}
            </Text>
          </View>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <PressableScale style={styles.done} onPress={close} accessibilityRole="button">
          <Text style={styles.doneText}>Done</Text>
        </PressableScale>
      </View>
    </Screen>
  );
}

const useStyles = createStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12 },
  barTitle: { fontSize: 16, fontWeight: '500', color: colors.ink },
  body: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 10 },
  title: { fontSize: 28, fontWeight: '400', color: colors.ink, letterSpacing: -0.6, lineHeight: 34 },
  sub: { fontSize: 14, color: colors.muted, marginBottom: 14 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, padding: 14,
  },
  icon: {
    width: 40, height: 40, borderRadius: 12, borderCurve: 'continuous', backgroundColor: colors.fill,
    alignItems: 'center', justifyContent: 'center',
  },
  rowTitle: { fontSize: 15, color: colors.ink },
  rowTime: { fontSize: 13, color: colors.rose, marginTop: 2 },
  previewLabel: { fontSize: 13, color: colors.muted, marginTop: 18 },
  preview: {
    flexDirection: 'row', gap: 12, alignItems: 'center', backgroundColor: colors.card, borderRadius: radius,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, padding: 14,
  },
  previewIcon: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.roseSoft, alignItems: 'center', justifyContent: 'center' },
  previewIconText: { color: colors.rose, fontWeight: '600', fontSize: 16 },
  previewHead: { flexDirection: 'row', justifyContent: 'space-between' },
  previewApp: { fontSize: 13, fontWeight: '500', color: colors.ink },
  previewTime: { fontSize: 12, color: colors.muted },
  previewBody: { fontSize: 14, color: colors.ink, marginTop: 2 },
  footer: { paddingHorizontal: 20, paddingBottom: 12 },
  done: { backgroundColor: colors.inverse, borderRadius: 999, paddingVertical: 17, alignItems: 'center' },
  doneText: { color: '#fff', fontSize: 16, fontWeight: '600' },
}));

export default function RemindersRoute() {
  return (
    <PremiumOnly icon={{ ios: 'bell.badge', android: 'notifications', web: 'notifications' }} title="Reminders that fit you" body="Nudges for your routine and a heads-up before opened products expire.">
      <RemindersRouteInner />
    </PremiumOnly>
  );
}
