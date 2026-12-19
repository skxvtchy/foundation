import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../components/Motion';
import { Screen } from '../components/Screen';
import { RoutineTime, currentRoutine, useRoutine } from '../routine';
import { createStyles, radius, useTheme } from '../theme';

/** Today's routine, step by step: tick each one off as you go. */
export default function RoutineRoute() {
  const { colors } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ time?: RoutineTime }>();
  const [time, setTime] = useState<RoutineTime>(params.time === 'night' || params.time === 'morning' ? params.time : currentRoutine());
  const { steps, productFor, toggle, isDone, progress, addStep, removeStep } = useRoutine();
  const [adding, setAdding] = useState(false);
  const [label, setLabel] = useState('');
  const [hint, setHint] = useState('');
  const submit = () => {
    if (label.trim()) addStep(time, label, hint);
    setLabel('');
    setHint('');
    setAdding(false);
  };
  const confirmRemove = (key: string, name: string) =>
    Alert.alert(`Remove "${name}"?`, 'It comes off your routine on this phone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeStep(time, key) },
    ]);
  const p = progress(time);
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen>
      <View style={styles.bar}>
        <Pressable onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back">
          <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={18} tintColor={colors.ink} />
        </Pressable>
        <Text style={styles.barTitle}>Routine</Text>
        <Pressable onPress={() => router.push('/reminders')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Reminders">
          <SymbolView name={{ ios: 'bell', android: 'notifications', web: 'notifications' }} size={18} tintColor={colors.ink} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.segment}>
          {(['morning', 'night'] as const).map((t) => (
            <Pressable key={t} style={[styles.segBtn, time === t && styles.segOn]} onPress={() => setTime(t)} accessibilityRole="tab" accessibilityState={{ selected: time === t }}>
              <Text style={[styles.segText, time === t && styles.segTextOn]}>{t === 'morning' ? 'Morning' : 'Night'}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.title}>{p.done === p.total ? 'All done' : `${p.done} of ${p.total} done`}</Text>
        <Text style={styles.sub}>{p.done === p.total ? 'Your skin thanks you.' : `About ${p.minutesLeft} minute${p.minutesLeft === 1 ? '' : 's'} left`}</Text>
        <View style={styles.track}>
          {steps[time].map((s) => (
            <View key={s.key} style={[styles.seg, isDone(time, s.key) && { backgroundColor: colors.rose }]} />
          ))}
        </View>

        {steps[time].map((s, i) => {
          const done = isDone(time, s.key);
          const product = s.category && productFor[s.category];
          return (
            <PressableScale
              key={s.key}
              style={[styles.step, done && styles.stepDone]}
              scaleTo={0.98}
              onPress={() => toggle(time, s)}
              onLongPress={s.custom ? () => confirmRemove(s.key, s.label) : undefined}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: done }}
              accessibilityLabel={`Step ${i + 1}, ${s.label}`}
            >
              <View style={styles.icon}>
                <SymbolView name={s.icon} size={20} tintColor={done ? colors.rose : colors.ink} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.stepTitle}>{i + 1}. {s.label}</Text>
                <Text style={styles.stepHint} numberOfLines={1}>
                  {product ? `${product.brand} ${product.name}` : s.hint}
                </Text>
              </View>
              <View style={[styles.check, done && styles.checkOn]}>
                {done && <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={13} weight="bold" tintColor="#fff" />}
              </View>
            </PressableScale>
          );
        })}

        {/* Your own steps: anything the plan doesn't cover */}
        {adding ? (
          <View style={styles.addCard}>
            <TextInput value={label} onChangeText={setLabel} placeholder="Step name, like Lip mask" placeholderTextColor={colors.tertiary} style={styles.addInput} autoFocus maxLength={40} returnKeyType="next" accessibilityLabel="Step name" />
            <TextInput value={hint} onChangeText={setHint} placeholder="How (optional)" placeholderTextColor={colors.tertiary} style={[styles.addInput, styles.addHint]} maxLength={80} returnKeyType="done" onSubmitEditing={submit} accessibilityLabel="How to do it" />
            <View style={styles.addRow}>
              <Pressable onPress={() => setAdding(false)} style={styles.addCancel} accessibilityRole="button"><Text style={styles.addCancelText}>Cancel</Text></Pressable>
              <PressableScale onPress={submit} style={[styles.addSave, !label.trim() && { opacity: 0.4 }]} disabled={!label.trim()} accessibilityRole="button"><Text style={styles.addSaveText}>Add to {time === 'morning' ? 'morning' : 'night'}</Text></PressableScale>
            </View>
          </View>
        ) : (
          <PressableScale onPress={() => setAdding(true)} style={styles.addStep} scaleTo={0.98} accessibilityRole="button">
            <View style={[styles.icon, { backgroundColor: colors.roseSoft }]}>
              <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={18} weight="semibold" tintColor={colors.rose} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.stepTitle, { color: colors.rose }]}>Add your own step</Text>
              <Text style={styles.stepHint}>Make it yours. Long-press a step you added to remove it.</Text>
            </View>
          </PressableScale>
        )}

        <Pressable onPress={() => router.push('/products')} style={styles.addLink} accessibilityRole="link">
          <Text style={styles.addText}>Choose the products you use</Text>
        </Pressable>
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
  body: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 10 },
  segment: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginBottom: 12 },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: 'center' },
  segOn: { backgroundColor: colors.card, shadowColor: colors.shadow, shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  segText: { fontSize: 14, color: colors.muted },
  segTextOn: { color: colors.ink, fontWeight: '500' },
  title: { fontSize: 28, fontWeight: '400', color: colors.ink, letterSpacing: -0.6 },
  sub: { fontSize: 14, color: colors.muted },
  track: { flexDirection: 'row', gap: 6, marginTop: 6, marginBottom: 12 },
  seg: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
  step: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.card, borderRadius: radius,
    borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, padding: 14,
  },
  stepDone: { borderColor: colors.roseSoft, backgroundColor: colors.roseTint },
  icon: {
    width: 44, height: 44, borderRadius: 14, borderCurve: 'continuous', backgroundColor: colors.fill,
    alignItems: 'center', justifyContent: 'center',
  },
  stepTitle: { fontSize: 16, color: colors.ink },
  stepHint: { fontSize: 13, color: colors.muted, marginTop: 2 },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, borderColor: colors.control, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  addStep: {
    flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radius, borderCurve: 'continuous', borderWidth: 1.5,
    borderStyle: 'dashed', borderColor: colors.roseSoft, padding: 14,
  },
  addCard: { backgroundColor: colors.card, borderRadius: radius, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, padding: 14, gap: 8 },
  addInput: { fontSize: 16, color: colors.ink, paddingVertical: 8 },
  addHint: { fontSize: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  addRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10, marginTop: 4 },
  addCancel: { paddingHorizontal: 12, paddingVertical: 10 },
  addCancelText: { fontSize: 15, color: colors.muted },
  addSave: { backgroundColor: colors.inverse, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 10 },
  addSaveText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  addLink: { alignSelf: 'center', padding: 10, marginTop: 4 },
  addText: { fontSize: 14, color: colors.rose },
  footer: { paddingHorizontal: 20, paddingBottom: 12 },
  done: { backgroundColor: colors.inverse, borderRadius: 999, paddingVertical: 17, alignItems: 'center' },
  doneText: { color: '#fff', fontSize: 16, fontWeight: '600' },
}));
