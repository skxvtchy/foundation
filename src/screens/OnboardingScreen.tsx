import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import {
  Animated, Easing, Image, ImageSourcePropType, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text,
  TextInput, View,
} from 'react-native';
import { isValidCode, normalizeCode } from '../referral';
import { Profile } from '../data/products';
import { colors, scriptFont } from '../theme';

type Option = { label: string; sub?: string; value: string; images?: ImageSourcePropType[] };

// Close-up skin swatches across light, medium and deep tones.
const SKIN_IMAGES: Record<string, ImageSourcePropType[]> = {
  oily: [require('../../assets/skin/oily-light.jpg'), require('../../assets/skin/oily-medium.jpg'), require('../../assets/skin/oily-deep.jpg')],
  dry: [require('../../assets/skin/dry-light.jpg'), require('../../assets/skin/dry-medium.jpg'), require('../../assets/skin/dry-deep.jpg')],
  combo: [require('../../assets/skin/combo-light.jpg'), require('../../assets/skin/combo-medium.jpg'), require('../../assets/skin/combo-deep.jpg')],
  normal: [require('../../assets/skin/normal-light.jpg'), require('../../assets/skin/normal-medium.jpg'), require('../../assets/skin/normal-deep.jpg')],
};
type Question = {
  key: Exclude<keyof Profile, 'email'>;
  title: string;
  hint?: string;
  multi?: boolean;
  options: Option[];
};

const QUESTIONS: Question[] = [
  {
    key: 'skill',
    title: 'How much makeup experience do you have?',
    options: [
      { label: 'Brand new', sub: 'I’ve barely used makeup', value: 'new' },
      { label: 'Some', sub: 'I do the basics', value: 'some' },
      { label: 'Confident', sub: 'I want to level up', value: 'confident' },
    ],
  },
  {
    key: 'skinType',
    title: 'What’s your skin type?',
    hint: 'Check a few hours after washing your face.',
    options: [
      { label: 'Oily', sub: 'Shiny all over by midday', value: 'oily', images: SKIN_IMAGES.oily },
      { label: 'Dry', sub: 'Feels tight, sometimes flaky', value: 'dry', images: SKIN_IMAGES.dry },
      { label: 'Combination', sub: 'Oily T-zone, dry cheeks', value: 'combo', images: SKIN_IMAGES.combo },
      { label: 'Normal', sub: 'Mostly balanced', value: 'normal', images: SKIN_IMAGES.normal },
    ],
  },
  {
    key: 'undertone',
    title: 'What’s your undertone?',
    hint: 'Veins look blue/purple = cool, green = warm, both = neutral. Not sure? Pick neutral and take the undertone quiz later.',
    options: [
      { label: 'Cool', sub: 'Pink or rosy hints', value: 'cool' },
      { label: 'Warm', sub: 'Golden or peachy hints', value: 'warm' },
      { label: 'Neutral / not sure', sub: 'A mix of both', value: 'neutral' },
    ],
  },
  {
    key: 'concerns',
    title: 'Anything you’d like help with?',
    hint: 'Pick all that apply.',
    multi: true,
    options: [
      { label: 'Breakouts', value: 'acne' },
      { label: 'Dark circles', value: 'dark-circles' },
      { label: 'Redness', value: 'redness' },
      { label: 'Large pores', value: 'pores' },
      { label: 'Sensitive skin', value: 'sensitivity' },
    ],
  },
  {
    key: 'coverage',
    title: 'How much coverage do you like?',
    options: [
      { label: 'Light', sub: 'Just even me out', value: 'light' },
      { label: 'Medium', sub: 'Cover most things', value: 'medium' },
      { label: 'Full', sub: 'Flawless, cover everything', value: 'full' },
    ],
  },
  {
    key: 'budget',
    title: 'What’s your budget per product?',
    options: [
      { label: '$ Drugstore', sub: 'Under ~$15', value: '1' },
      { label: '$$ Mid-range', sub: 'About $15–35', value: '2' },
      { label: '$$$ Splurge', sub: '$35+', value: '3' },
    ],
  },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidEmail = (e: string) => EMAIL_RE.test(e.trim());

type Props = {
  initial?: Profile | null;
  onDone: (profile: Profile) => void;
  onCancel?: () => void;
  /** Prefills the email step, e.g. from the signed-in account. */
  defaultEmail?: string;
};

type Step = { kind: 'email' } | { kind: 'question'; q: Question } | { kind: 'referral' } | { kind: 'building' };

const BUILD_STEPS = ['Reading your skin type', 'Matching your undertone', 'Filtering by budget', 'Picking your kit'];

export function OnboardingScreen({ initial, onDone, onCancel, defaultEmail }: Props) {
  const editing = !!initial;
  const steps: Step[] = [
    { kind: 'email' },
    ...QUESTIONS.map((q) => ({ kind: 'question' as const, q })),
    // First run only: invite code, then the "building your kit" screen.
    ...(editing ? [] : [{ kind: 'referral' as const }, { kind: 'building' as const }]),
  ];
  const [idx, setIdx] = useState(0);
  const [email, setEmail] = useState(initial?.email ?? defaultEmail ?? '');
  const [touched, setTouched] = useState(false);
  const [code, setCode] = useState(initial?.referredBy ?? '');
  const [answers, setAnswers] = useState<Record<string, string | string[]>>((): Record<string, string | string[]> =>
    initial
      ? {
          skill: initial.skill,
          skinType: initial.skinType,
          undertone: initial.undertone,
          concerns: initial.concerns,
          coverage: initial.coverage,
          budget: String(initial.budget),
        }
      : { concerns: [] },
  );

  const step = steps[idx];
  const progressSteps = steps.filter((s) => s.kind !== 'building').length;
  const emailOk = isValidEmail(email);
  const codeNorm = normalizeCode(code);
  const codeOk = codeNorm === '' || isValidCode(codeNorm);
  const q = step.kind === 'question' ? step.q : null;
  const value = q ? answers[q.key] : undefined;
  const lastInput = idx === progressSteps - 1;

  const finish = () =>
    onDone({
      email: email.trim().toLowerCase(),
      skill: answers.skill as Profile['skill'],
      skinType: answers.skinType as Profile['skinType'],
      undertone: answers.undertone as Profile['undertone'],
      concerns: answers.concerns as Profile['concerns'],
      coverage: answers.coverage as Profile['coverage'],
      budget: Number(answers.budget) as Profile['budget'],
      ...(codeNorm ? { referredBy: codeNorm } : {}),
    });

  const canContinue =
    step.kind === 'email' ? emailOk : step.kind === 'referral' ? codeOk : q ? q.multi || typeof value === 'string' : false;

  const select = (v: string) => {
    if (!q) return;
    if (q.multi) {
      const cur = (value as string[]) ?? [];
      setAnswers({ ...answers, [q.key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] });
    } else {
      setAnswers({ ...answers, [q.key]: v });
    }
  };

  const next = () => {
    if (step.kind === 'email' && !emailOk) return setTouched(true);
    if (!canContinue) return;
    if (editing && lastInput) return finish();
    setIdx(idx + 1);
  };

  if (step.kind === 'building') return <Building onFinished={finish} />;

  const ctaLabel =
    editing && lastInput
      ? 'Save'
      : q?.multi && (value as string[]).length === 0
        ? 'None of these'
        : 'Continue';

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        {idx > 0 || onCancel ? (
          <Pressable
            style={styles.backBtn}
            onPress={() => (idx > 0 ? setIdx(idx - 1) : onCancel?.())}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={idx > 0 ? 'Back' : 'Cancel'}
          >
            <SymbolView
              name={idx > 0 ? 'chevron.left' : 'xmark'}
              size={16}
              weight="semibold"
              tintColor={colors.ink}
              fallback={<Text style={styles.backText}>{idx > 0 ? '‹' : '×'}</Text>}
            />
          </Pressable>
        ) : (
          <View style={styles.backBtnPlaceholder} />
        )}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${((idx + 1) / progressSteps) * 100}%` }]} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {step.kind === 'email' && (
          <>
            {!editing && <Text style={styles.logo}>Baddies</Text>}
            <Text style={styles.title}>What’s your email?</Text>
            <Text style={styles.hint}>A few quick questions and we’ll build your makeup kit.</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              onBlur={() => setTouched(true)}
              onSubmitEditing={next}
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="next"
              autoFocus={!editing}
              style={[styles.input, touched && !emailOk && styles.inputBad]}
            />
            {touched && !emailOk && <Text style={styles.error}>Enter a valid email, like name@example.com.</Text>}
          </>
        )}

        {step.kind === 'referral' && (
          <>
            <Text style={styles.title}>Got an invite code?</Text>
            <Text style={styles.hint}>If a friend sent you Baddies, enter their code. You can skip this.</Text>
            <TextInput
              value={code}
              onChangeText={(t) => setCode(t.toUpperCase())}
              onSubmitEditing={next}
              placeholder="e.g. MAYA7K2Q"
              placeholderTextColor={colors.muted}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={14}
              returnKeyType="done"
              style={[styles.input, styles.codeInput, !codeOk && styles.inputBad]}
            />
            {!codeOk && <Text style={styles.error}>Codes are 6–12 letters and numbers.</Text>}
          </>
        )}

        {q && (
          <>
            <Text style={styles.title}>{q.title}</Text>
            {q.hint && <Text style={styles.hint}>{q.hint}</Text>}
            <View style={styles.options}>
              {q.options.map((o) => {
                const on = q.multi ? ((value as string[]) ?? []).includes(o.value) : value === o.value;
                if (o.images) {
                  return (
                    <Pressable key={o.value} style={[styles.imageCard, on && styles.optionOn]} onPress={() => select(o.value)}>
                      <View style={styles.imageRow}>
                        {o.images.map((src, i) => (
                          <Image key={i} source={src} style={styles.swatch} />
                        ))}
                      </View>
                      <View style={styles.imageCardText}>
                        <Text style={[styles.optionLabel, on && styles.textOn]}>{o.label}</Text>
                        {o.sub && <Text style={[styles.optionSub, on && styles.subOn]}>{o.sub}</Text>}
                      </View>
                    </Pressable>
                  );
                }
                return (
                  <Pressable key={o.value} style={[styles.option, on && styles.optionOn]} onPress={() => select(o.value)}>
                    <View style={styles.flex}>
                      <Text style={[styles.optionLabel, on && styles.textOn]}>{o.label}</Text>
                      {o.sub && <Text style={[styles.optionSub, on && styles.subOn]}>{o.sub}</Text>}
                    </View>
                    {q.multi && (
                      <View style={[styles.check, on && styles.checkOn]}>
                        {on && <Text style={styles.checkMark}>✓</Text>}
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable style={[styles.cta, !canContinue && styles.ctaOff]} disabled={!canContinue} onPress={next}>
          <Text style={styles.ctaText}>{step.kind === 'referral' && codeNorm === '' ? 'Skip' : ctaLabel}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

/** "Building your kit" screen: a counter to 100% with a checklist, then calls onFinished. */
function Building({ onFinished }: { onFinished: () => void }) {
  const [progress] = useState(() => new Animated.Value(0));
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const id = progress.addListener(({ value }) => setPct(Math.round(value * 100)));
    Animated.timing(progress, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(
      ({ finished }) => finished && setTimeout(onFinished, 350),
    );
    return () => progress.removeListener(id);
  }, [progress, onFinished]);

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={styles.building}>
      <Text style={styles.pct}>{pct}%</Text>
      <Text style={styles.buildTitle}>Building your kit</Text>
      <View style={styles.buildTrack}>
        <Animated.View style={[styles.buildFill, { width }]} />
      </View>
      <View style={styles.buildList}>
        {BUILD_STEPS.map((label, i) => {
          const done = pct >= ((i + 1) / BUILD_STEPS.length) * 100 - 1;
          return (
            <View key={label} style={styles.buildRow}>
              <View style={[styles.buildDot, done && styles.buildDotOn]}>
                {done && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <Text style={[styles.buildLabel, done && styles.buildLabelOn]}>{label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const PILL_BG = '#F3EDEF';

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: PILL_BG, alignItems: 'center', justifyContent: 'center' },
  backBtnPlaceholder: { width: 40, height: 40 },
  backText: { fontSize: 22, color: colors.ink, fontWeight: '600' },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: PILL_BG, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2, backgroundColor: colors.ink },
  body: { paddingHorizontal: 24, paddingTop: 28, paddingBottom: 32 },
  logo: { fontFamily: scriptFont, fontSize: 36, lineHeight: 58, color: colors.rose, marginBottom: 4 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  hint: { color: colors.muted, fontSize: 16, lineHeight: 22, marginTop: 10 },
  options: { marginTop: 28, gap: 12 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: PILL_BG,
    borderRadius: 18, paddingHorizontal: 20, paddingVertical: 18,
  },
  optionOn: { backgroundColor: colors.ink },
  optionLabel: { fontSize: 17, fontWeight: '600', color: colors.ink },
  optionSub: { fontSize: 14, color: colors.muted, marginTop: 3 },
  textOn: { color: '#fff' },
  subOn: { color: 'rgba(255,255,255,0.7)' },
  imageCard: { backgroundColor: PILL_BG, borderRadius: 20, padding: 8 },
  imageRow: { flexDirection: 'row', gap: 4, borderRadius: 14, overflow: 'hidden' },
  swatch: { flex: 1, aspectRatio: 1.2 },
  imageCardText: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8 },
  check: {
    width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: '#D8CDD1',
    alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: '#fff', borderColor: '#fff' },
  checkMark: { color: colors.ink, fontWeight: '800', fontSize: 13 },
  input: {
    backgroundColor: PILL_BG, borderRadius: 18, borderWidth: 2, borderColor: 'transparent',
    paddingHorizontal: 20, paddingVertical: 18, fontSize: 18, color: colors.ink, marginTop: 28,
  },
  codeInput: { fontSize: 22, fontWeight: '700', letterSpacing: 3, textAlign: 'center' },
  inputBad: { borderColor: colors.bad },
  error: { color: colors.bad, fontSize: 14, marginTop: 8 },
  footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16 },
  cta: { backgroundColor: colors.ink, borderRadius: 999, height: 58, alignItems: 'center', justifyContent: 'center' },
  ctaOff: { backgroundColor: '#CFC4C8' },
  ctaText: { color: '#fff', fontWeight: '700', fontSize: 17 },
  building: { flex: 1, paddingHorizontal: 32, justifyContent: 'center' },
  pct: { fontSize: 72, fontWeight: '800', color: colors.ink, textAlign: 'center', letterSpacing: -2 },
  buildTitle: { fontSize: 22, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 4 },
  buildTrack: { height: 8, borderRadius: 4, backgroundColor: PILL_BG, marginTop: 28, overflow: 'hidden' },
  buildFill: { height: '100%', borderRadius: 4, backgroundColor: colors.rose },
  buildList: { marginTop: 36, gap: 16 },
  buildRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  buildDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: PILL_BG, alignItems: 'center', justifyContent: 'center' },
  buildDotOn: { backgroundColor: colors.roseSoft },
  buildLabel: { fontSize: 16, color: colors.muted, fontWeight: '500' },
  buildLabelOn: { color: colors.ink, fontWeight: '600' },
});
