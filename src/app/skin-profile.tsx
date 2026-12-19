import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { PressableScale } from '../components/Motion';
import { saveOnboarding } from '../onboardingSync';
import { AnswerKey, Q } from '../screens/OnboardingScreen';
import { createStyles } from '../theme';
import { Profile } from '../data/products';

/** The questions shown when editing, in this order. */
const KEYS: { key: AnswerKey; label: string }[] = [
  { key: 'skinType', label: 'Skin type' },
  { key: 'undertone', label: 'Undertone' },
  { key: 'concerns', label: 'Concerns' },
  { key: 'goals', label: 'Goals' },
  { key: 'coverage', label: 'Coverage' },
  { key: 'skill', label: 'Makeup skill' },
  { key: 'budget', label: 'Budget' },
];

type Values = Partial<Record<AnswerKey, string | string[]>>;

const fromProfile = (p: Profile): Values => ({
  skinType: p.skinType,
  undertone: p.undertone,
  concerns: p.concerns ?? [],
  goals: p.goals ?? [],
  coverage: p.coverage,
  skill: p.skill,
  budget: p.budget != null ? String(p.budget) : undefined,
});

/** Edit your skin profile on one page: tap to change, then Save. */
export default function SkinProfileRoute() {
  const styles = useStyles();
  const { profile, setProfile } = useApp();
  const [values, setValues] = useState<Values>(() => (profile ? fromProfile(profile) : {}));
  const close = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  if (!profile) return null;

  const toggle = (key: AnswerKey, v: string) => {
    const multi = Q[key].multi;
    setValues((cur) => {
      if (!multi) return { ...cur, [key]: v };
      const list = (cur[key] as string[] | undefined) ?? [];
      return { ...cur, [key]: list.includes(v) ? list.filter((x) => x !== v) : [...list, v] };
    });
  };

  const save = () => {
    const next: Profile = {
      ...profile,
      skinType: values.skinType as Profile['skinType'],
      undertone: values.undertone as Profile['undertone'],
      concerns: values.concerns as Profile['concerns'],
      goals: values.goals as string[],
      coverage: values.coverage as Profile['coverage'],
      skill: values.skill as Profile['skill'],
      budget: Number(values.budget) as Profile['budget'],
    };
    setProfile(next);
    void saveOnboarding(next);
    close();
  };

  return (
    // A bottom sheet: drag it down to close without saving.
    <View style={styles.sheet}>
      <ScrollView contentContainerStyle={styles.body}>
        <Text style={styles.title}>Skin profile</Text>
        <Text style={styles.sub}>Tap to change. Your picks and plan update to match.</Text>
        {KEYS.map(({ key, label }) => {
          const q = Q[key];
          const cur = values[key];
          return (
            <View key={key} style={styles.group}>
              <Text style={styles.label}>
                {label}
                {q.multi ? <Text style={styles.multi}>  · pick any</Text> : null}
              </Text>
              <View style={styles.chips}>
                {q.options.map((o) => {
                  const on = Array.isArray(cur) ? cur.includes(o.value) : cur === o.value;
                  return (
                    <Pressable
                      key={o.value}
                      onPress={() => toggle(key, o.value)}
                      style={[styles.chip, on && styles.chipOn]}
                      accessibilityRole={q.multi ? 'checkbox' : 'radio'}
                      accessibilityState={{ checked: on }}
                    >
                      <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
      <View style={styles.footer} pointerEvents="box-none">
        <PressableScale style={styles.saveBtn} onPress={save} accessibilityRole="button">
          <Text style={styles.saveText}>Save</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  sheet: { flex: 1, backgroundColor: colors.bg, paddingTop: 22 },
  body: { paddingHorizontal: 20, paddingBottom: 120 },
  title: { fontSize: 28, fontWeight: '600', color: colors.ink, letterSpacing: -0.4, marginTop: 4 },
  sub: { fontSize: 15, color: colors.muted, marginTop: 4, marginBottom: 8 },
  group: { marginTop: 22 },
  label: { fontSize: 15, fontWeight: '600', color: colors.ink, marginBottom: 10 },
  multi: { fontWeight: '400', color: colors.muted, fontSize: 13 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingVertical: 10, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: colors.line,
    backgroundColor: colors.card,
  },
  chipOn: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  chipText: { fontSize: 14, color: colors.ink },
  chipTextOn: { color: '#fff', fontWeight: '500' },
  footer: { position: 'absolute', left: 20, right: 20, bottom: 34, backgroundColor: 'transparent' },
  saveBtn: {
    height: 58, borderRadius: 999, backgroundColor: colors.inverse, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
  },
  saveText: { color: '#fff', fontSize: 17, fontWeight: '600' },
}));
