import { useState } from 'react';
import {
  Image, ImageSourcePropType, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { Profile } from '../data/products';
import { colors, radius, scriptFont } from '../theme';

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

export function OnboardingScreen({ initial, onDone, onCancel, defaultEmail }: Props) {
  // Step 0 is the email step; steps 1..N are the questions.
  const [idx, setIdx] = useState(0);
  const [email, setEmail] = useState(initial?.email ?? defaultEmail ?? '');
  const [touched, setTouched] = useState(false);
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

  const total = QUESTIONS.length + 1;
  const isEmailStep = idx === 0;
  const q = QUESTIONS[Math.max(0, idx - 1)];
  const value = answers[q.key];
  const last = idx === total - 1;
  const emailOk = isValidEmail(email);
  const canContinue = isEmailStep ? emailOk : q.multi || typeof value === 'string';

  const select = (v: string) => {
    if (q.multi) {
      const cur = (value as string[]) ?? [];
      setAnswers({ ...answers, [q.key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] });
    } else {
      setAnswers({ ...answers, [q.key]: v });
    }
  };

  const next = () => {
    if (isEmailStep && !emailOk) return setTouched(true);
    if (!last) return setIdx(idx + 1);
    onDone({
      email: email.trim().toLowerCase(),
      skill: answers.skill as Profile['skill'],
      skinType: answers.skinType as Profile['skinType'],
      undertone: answers.undertone as Profile['undertone'],
      concerns: answers.concerns as Profile['concerns'],
      coverage: answers.coverage as Profile['coverage'],
      budget: Number(answers.budget) as Profile['budget'],
    });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        {idx > 0 ? (
          <Pressable onPress={() => setIdx(idx - 1)} hitSlop={12}>
            <Text style={styles.link}>‹ Back</Text>
          </Pressable>
        ) : onCancel ? (
          <Pressable onPress={onCancel} hitSlop={12}>
            <Text style={styles.link}>Cancel</Text>
          </Pressable>
        ) : (
          <View />
        )}
        <Text style={styles.count}>
          {idx + 1} / {total}
        </Text>
      </View>
      <View style={styles.dots}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[styles.dot, i <= idx && styles.dotOn]} />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {isEmailStep ? (
          <>
            {!initial && <Text style={styles.logo}>Baddies</Text>}
            <Text style={styles.title}>What’s your email?</Text>
            <Text style={styles.hint}>
              We’ll use it for your account. Then a few quick questions to build your product kit.
            </Text>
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
              autoFocus={!initial}
              style={[styles.input, touched && !emailOk && styles.inputBad]}
            />
            {touched && !emailOk && <Text style={styles.error}>Enter a valid email, like name@example.com.</Text>}
          </>
        ) : (
          <>
        <Text style={styles.title}>{q.title}</Text>
        {q.hint && <Text style={styles.hint}>{q.hint}</Text>}

        {q.options.map((o) => {
          const on = q.multi ? ((value as string[]) ?? []).includes(o.value) : value === o.value;
          if (o.images) {
            return (
              <Pressable
                key={o.value}
                style={[styles.imageCard, on && styles.imageCardOn]}
                onPress={() => select(o.value)}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${o.label}. ${o.sub ?? ''}`}
              >
                <View style={styles.imageRow}>
                  {o.images.map((src, i) => (
                    <Image key={i} source={src} style={styles.swatch} />
                  ))}
                </View>
                <View style={styles.imageCardText}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.optionLabel}>{o.label}</Text>
                    {o.sub && <Text style={styles.optionSub}>{o.sub}</Text>}
                  </View>
                  <View style={[styles.radio, on && styles.markOn]}>
                    {on && <Text style={styles.markText}>✓</Text>}
                  </View>
                </View>
              </Pressable>
            );
          }
          return (
            <Pressable key={o.value} style={[styles.option, on && styles.optionOn]} onPress={() => select(o.value)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionLabel}>{o.label}</Text>
                {o.sub && <Text style={styles.optionSub}>{o.sub}</Text>}
              </View>
              <View style={[q.multi ? styles.check : styles.radio, on && styles.markOn]}>
                {on && <Text style={styles.markText}>✓</Text>}
              </View>
            </Pressable>
          );
        })}
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <Pressable
          style={[styles.primaryBtn, !canContinue && { opacity: 0.4 }]}
          disabled={!canContinue}
          onPress={next}
        >
          <Text style={styles.primaryText}>
            {last ? 'See my products ✨' : !isEmailStep && q.multi && (value as string[]).length === 0 ? 'None of these' : 'Continue'}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 12,
  },
  link: { color: colors.rose, fontSize: 16, fontWeight: '600' },
  count: { color: colors.muted, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: 6, paddingHorizontal: 20 },
  dot: { flex: 1, height: 5, borderRadius: 3, backgroundColor: colors.line },
  dotOn: { backgroundColor: colors.rose },
  body: { padding: 20, paddingBottom: 32 },
  logo: { fontFamily: scriptFont, fontSize: 36, lineHeight: 58, color: colors.rose, marginBottom: 4 },
  title: { fontSize: 26, fontWeight: '800', color: colors.ink, marginBottom: 8 },
  hint: { color: colors.muted, fontSize: 15, lineHeight: 21, marginBottom: 8 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card,
    borderRadius: radius, padding: 16, marginTop: 10, borderWidth: 2, borderColor: colors.line,
  },
  optionOn: { borderColor: colors.rose, backgroundColor: colors.roseSoft },
  imageCard: {
    backgroundColor: colors.card, borderRadius: radius, marginTop: 14, padding: 8,
    borderWidth: 1, borderColor: colors.line,
  },
  imageCardOn: { borderWidth: 2, borderColor: colors.rose, padding: 7 },
  imageRow: { flexDirection: 'row', gap: 4, borderRadius: radius - 6, overflow: 'hidden' },
  swatch: { flex: 1, aspectRatio: 1 },
  imageCardText: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 8, paddingTop: 12, paddingBottom: 6 },
  optionLabel: { fontSize: 17, fontWeight: '600', color: colors.ink },
  optionSub: { fontSize: 14, color: colors.muted, marginTop: 2 },
  radio: {
    width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center',
  },
  check: {
    width: 26, height: 26, borderRadius: 7, borderWidth: 2, borderColor: colors.line,
    alignItems: 'center', justifyContent: 'center',
  },
  markOn: { backgroundColor: colors.rose, borderColor: colors.rose },
  markText: { color: '#fff', fontWeight: '800', fontSize: 14 },
  input: {
    backgroundColor: colors.card, borderRadius: 12, borderWidth: 2, borderColor: colors.line,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 17, color: colors.ink, marginTop: 12,
  },
  inputBad: { borderColor: colors.bad },
  error: { color: colors.bad, fontSize: 14, marginTop: 8 },
  footer: { padding: 20, paddingTop: 10 },
  primaryBtn: { backgroundColor: colors.rose, borderRadius: 12, padding: 16, alignItems: 'center' },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
});
