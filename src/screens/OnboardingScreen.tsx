import * as ImagePicker from 'expo-image-picker';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Image, ImageSourcePropType, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { cleanUsername } from '../components/Avatar';
import { EdgeSwipeBack } from '../components/EdgeSwipeBack';
import { isValidCode, normalizeCode } from '../referral';
import { Profile } from '../data/products';
import { PRIVACY_URL, TERMS_URL } from '../iap';
import { pickPhoto, savePhoto } from '../photos';
import { requestReminderPermission } from '../reminders';
import { colors } from '../theme';
import { USERNAME_MESSAGE, useUsernameCheck } from '../useUsernameCheck';

type Option = { label: string; sub?: string; value: string; emoji?: string; images?: ImageSourcePropType[] };

// Close-up skin swatches across light, medium and deep tones.
const SKIN_IMAGES: Record<string, ImageSourcePropType[]> = {
  oily: [require('../../assets/skin/oily-light.jpg'), require('../../assets/skin/oily-medium.jpg'), require('../../assets/skin/oily-deep.jpg')],
  dry: [require('../../assets/skin/dry-light.jpg'), require('../../assets/skin/dry-medium.jpg'), require('../../assets/skin/dry-deep.jpg')],
  combo: [require('../../assets/skin/combo-light.jpg'), require('../../assets/skin/combo-medium.jpg'), require('../../assets/skin/combo-deep.jpg')],
  normal: [require('../../assets/skin/normal-light.jpg'), require('../../assets/skin/normal-medium.jpg'), require('../../assets/skin/normal-deep.jpg')],
};

type AnswerKey = 'goals' | 'skill' | 'frequency' | 'skinType' | 'undertone' | 'concerns' | 'coverage' | 'budget';

type Question = {
  key: AnswerKey;
  title: string;
  hint?: string;
  multi?: boolean;
  options: Option[];
};

const Q: Record<AnswerKey, Question> = {
  goals: {
    key: 'goals',
    title: 'What brings you to Baddies?',
    hint: 'Pick all that apply.',
    multi: true,
    options: [
      { emoji: '🎨', label: 'Find my perfect shades', value: 'shades' },
      { emoji: '📚', label: 'Learn makeup step by step', value: 'learn' },
      { emoji: '✨', label: 'Try new looks on my face', value: 'looks' },
      { emoji: '🧴', label: 'Build a kit that works for me', value: 'kit' },
      { emoji: '📸', label: 'Track my glow-up', value: 'track' },
    ],
  },
  skill: {
    key: 'skill',
    title: 'How much makeup experience do you have?',
    options: [
      { emoji: '🌱', label: 'Brand new', sub: 'I’ve barely used makeup', value: 'new' },
      { emoji: '💄', label: 'Some', sub: 'I do the basics', value: 'some' },
      { emoji: '👑', label: 'Confident', sub: 'I want to level up', value: 'confident' },
    ],
  },
  frequency: {
    key: 'frequency',
    title: 'How often do you wear makeup?',
    options: [
      { label: 'Every day', value: 'daily' },
      { label: 'A few times a week', value: 'weekly' },
      { label: 'Special occasions', value: 'occasions' },
      { label: 'Not yet, but I want to start', value: 'starting' },
    ],
  },
  skinType: {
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
  undertone: {
    key: 'undertone',
    title: 'What’s your undertone?',
    hint: 'Veins look blue/purple = cool, green = warm, both = neutral. Not sure? Pick neutral and take the undertone quiz later.',
    options: [
      { label: 'Cool', sub: 'Pink or rosy hints', value: 'cool' },
      { label: 'Warm', sub: 'Golden or peachy hints', value: 'warm' },
      { label: 'Neutral / not sure', sub: 'A mix of both', value: 'neutral' },
    ],
  },
  concerns: {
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
  coverage: {
    key: 'coverage',
    title: 'How much coverage do you like?',
    options: [
      { label: 'Light', sub: 'Just even me out', value: 'light' },
      { label: 'Medium', sub: 'Cover most things', value: 'medium' },
      { label: 'Full', sub: 'Flawless, cover everything', value: 'full' },
    ],
  },
  budget: {
    key: 'budget',
    title: 'What’s your budget per product?',
    options: [
      { label: '$ Drugstore', sub: 'Under ~$15', value: '1' },
      { label: '$$ Mid-range', sub: 'About $15–35', value: '2' },
      { label: '$$$ Splurge', sub: '$35+', value: '3' },
    ],
  },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidEmail = (e: string) => EMAIL_RE.test(e.trim());

export type OnboardingResult = { profile: Profile; remindersOn: boolean };

type Props = {
  initial?: Profile | null;
  onDone: (result: OnboardingResult) => void;
  onCancel?: () => void;
  /** The signed-in account's email. When set, the email question is skipped. */
  defaultEmail?: string;
};

type Step =
  | { kind: 'email' }
  | { kind: 'username' }
  | { kind: 'question'; q: Question }
  | { kind: 'note'; emoji: string; title: string; body: (a: Answers) => string }
  | { kind: 'referral' }
  | { kind: 'notifications' }
  | { kind: 'photos' }
  | { kind: 'selfie' }
  | { kind: 'consent' }
  | { kind: 'building' };

type Answers = Record<string, string | string[]>;

const SKILL_NOTE: Record<string, string> = {
  new: 'Perfect. We’ll keep it simple: every look comes with photo steps on your own face, so you always know what comes next.',
  some: 'Nice. We’ll build on your basics with new looks and the shades that suit you best.',
  confident: 'Love that. We’ll skip the basics and get straight to new looks and products picked for your skin.',
};

/** First-run flow (after sign-up): questions with short encouragement screens → permissions → selfie → consent → building. */
function firstRunSteps(askEmail: boolean): Step[] {
  return [
    ...(askEmail ? [{ kind: 'email' } as const] : []),
    { kind: 'username' },
    { kind: 'question', q: Q.goals },
    { kind: 'question', q: Q.skill },
    {
      kind: 'note',
      emoji: '💖',
      title: 'You’re in the right place',
      body: (a) => SKILL_NOTE[a.skill as string] ?? SKILL_NOTE.some,
    },
    { kind: 'question', q: Q.frequency },
    { kind: 'question', q: Q.skinType },
    { kind: 'question', q: Q.undertone },
    {
      kind: 'note',
      emoji: '🎨',
      title: 'Undertone is the secret',
      body: () =>
        'The right undertone is why some shades look like “you” and others look off. We’ll filter every product and look by yours.',
    },
    { kind: 'question', q: Q.concerns },
    { kind: 'question', q: Q.coverage },
    { kind: 'question', q: Q.budget },
    { kind: 'referral' },
    { kind: 'notifications' },
    { kind: 'photos' },
    { kind: 'selfie' },
    { kind: 'consent' },
    { kind: 'building' },
  ];
}

/** Editing from Profile: just the questions. */
function editSteps(askEmail: boolean): Step[] {
  return [
    ...(askEmail ? [{ kind: 'email' } as const] : []),
    ...(['goals', 'skill', 'frequency', 'skinType', 'undertone', 'concerns', 'coverage', 'budget'] as const).map(
      (k) => ({ kind: 'question' as const, q: Q[k] }),
    ),
  ];
}

export function OnboardingScreen({ initial, onDone, onCancel, defaultEmail }: Props) {
  const editing = !!initial;
  const askEmail = !defaultEmail;
  const [steps] = useState(() => (editing ? editSteps(askEmail) : firstRunSteps(askEmail)));
  const [idx, setIdx] = useState(0);
  const [email, setEmail] = useState(initial?.email ?? defaultEmail ?? '');
  const [touched, setTouched] = useState(false);
  const [code, setCode] = useState(initial?.referredBy ?? '');
  const [remindersOn, setRemindersOn] = useState(false);
  const [agreed, setAgreed] = useState(!!initial?.termsAcceptedAt);
  const [aiConsent, setAiConsent] = useState(initial?.aiPhotoConsent ?? false);
  const [asking, setAsking] = useState(false);
  const [selfieUri, setSelfieUri] = useState(initial?.selfieUri);
  const [username, setUsername] = useState(
    () => initial?.username ?? cleanUsername((initial?.email ?? defaultEmail ?? '').split('@')[0]).slice(0, 24),
  );
  const usernameStatus = useUsernameCheck(username, initial?.username);
  const usernameOk = usernameStatus === 'available' || usernameStatus === 'unchecked';
  const [answers, setAnswers] = useState<Answers>((): Answers =>
    initial
      ? {
          goals: initial.goals ?? [],
          skill: initial.skill,
          frequency: initial.frequency ?? '',
          skinType: initial.skinType,
          undertone: initial.undertone,
          concerns: initial.concerns,
          coverage: initial.coverage,
          budget: String(initial.budget),
        }
      : { goals: [], concerns: [] },
  );

  const step = steps[idx];
  // The bar covers every step before the building screen.
  const progressSteps: Step[] = steps.filter((s) => s.kind !== 'building');
  const progressIdx = progressSteps.indexOf(step);
  const emailOk = isValidEmail(email);
  const codeNorm = normalizeCode(code);
  const codeOk = codeNorm === '' || isValidCode(codeNorm);
  const q = step.kind === 'question' ? step.q : null;
  const value = q ? answers[q.key] : undefined;
  const isLast = idx === steps.length - 1;

  const finish = () =>
    onDone({
      remindersOn,
      profile: {
        email: email.trim().toLowerCase(),
        skill: answers.skill as Profile['skill'],
        skinType: answers.skinType as Profile['skinType'],
        undertone: answers.undertone as Profile['undertone'],
        concerns: answers.concerns as Profile['concerns'],
        coverage: answers.coverage as Profile['coverage'],
        budget: Number(answers.budget) as Profile['budget'],
        goals: answers.goals as string[],
        ...(answers.frequency ? { frequency: answers.frequency as string } : {}),
        ...(codeNorm ? { referredBy: codeNorm } : {}),
        termsAcceptedAt: initial?.termsAcceptedAt ?? new Date().toISOString(),
        aiPhotoConsent: aiConsent,
        ...(selfieUri ? { selfieUri } : {}),
        ...(username ? { username } : {}),
        ...(initial?.displayName ? { displayName: initial.displayName } : {}),
        ...(initial?.avatarUri ? { avatarUri: initial.avatarUri } : {}),
      },
    });

  const canContinue =
    step.kind === 'email'
      ? emailOk
      : step.kind === 'username'
        ? usernameOk
        : step.kind === 'referral'
        ? codeOk
        : step.kind === 'consent'
          ? agreed
          : step.kind === 'selfie'
            ? !!selfieUri
          : q
            ? q.multi || (typeof value === 'string' && value !== '')
            : true;

  const select = (v: string) => {
    if (!q) return;
    if (q.multi) {
      const cur = (value as string[]) ?? [];
      setAnswers({ ...answers, [q.key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] });
    } else {
      setAnswers({ ...answers, [q.key]: v });
    }
  };

  const chooseSelfie = async (source: 'camera' | 'library') => {
    setAsking(true);
    try {
      const p = await pickPhoto(source, false, true);
      // Copy out of the picker's temporary folder so the photo survives app restarts.
      if (p) setSelfieUri(await savePhoto(p.uri));
    } catch {
      // Cancelled, or permission denied (pickPhoto already explained that).
    } finally {
      setAsking(false);
    }
  };

  const advance = () => {
    if (editing && isLast) return finish();
    // Suggest a username from the email they just typed.
    if (step.kind === 'email' && !username) setUsername(cleanUsername(email.split('@')[0]).slice(0, 24));
    setIdx((i) => i + 1);
  };

  // Apple: a screen shown before a permission prompt must always lead to the system prompt
  // (no "Not now" that skips it). Whatever the person picks there, we move on.
  const askPermission = async (ask: () => Promise<unknown>) => {
    setAsking(true);
    try {
      await ask();
    } catch {
      // Permission APIs can throw on web or in the simulator; carry on either way.
    } finally {
      setAsking(false);
      advance();
    }
  };

  const goBack = useCallback(() => (idx > 0 ? setIdx(idx - 1) : onCancel?.()), [idx, onCancel]);

  const next = () => {
    if (step.kind === 'email' && !emailOk) return setTouched(true);
    if (!canContinue || asking) return;
    if (step.kind === 'notifications') {
      return askPermission(async () => setRemindersOn((await requestReminderPermission()) === 'granted'));
    }
    if (step.kind === 'photos') {
      return askPermission(async () => {
        await ImagePicker.requestCameraPermissionsAsync();
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      });
    }
    advance();
  };

  if (step.kind === 'building') return <Building answers={answers} onFinished={finish} />;

  const ctaLabel =
    editing && isLast
      ? 'Save'
      : step.kind === 'referral' && codeNorm === ''
        ? 'Skip'
        : step.kind === 'notifications' || step.kind === 'photos'
          ? 'Continue'
          : step.kind === 'consent'
            ? 'Agree & continue'
            : q?.multi && (value as string[]).length === 0
              ? 'None of these'
              : 'Continue';

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Swipe from the left edge to go back a step (or cancel when editing). */}
      <EdgeSwipeBack enabled={idx > 0 || !!onCancel} onBack={goBack} />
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
          <View style={[styles.fill, { width: `${((progressIdx + 1) / progressSteps.length) * 100}%` }]} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {step.kind === 'email' && (
          <>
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

        {step.kind === 'username' && (
          <>
            <Text style={styles.title}>Pick a username</Text>
            <Text style={styles.hint}>It’s how friends find and follow you. You can change it later.</Text>
            <View
              style={[
                styles.input,
                styles.usernameBox,
                (usernameStatus === 'taken' || usernameStatus === 'invalid') && styles.inputBad,
              ]}
            >
              <Text style={styles.at}>@</Text>
              <TextInput
                value={username}
                onChangeText={(t) => setUsername(cleanUsername(t))}
                onSubmitEditing={next}
                placeholder="username"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
                maxLength={24}
                returnKeyType="next"
                autoFocus
                style={styles.usernameInput}
              />
            </View>
            <Text
              style={[
                styles.usernameStatus,
                usernameStatus === 'available' && { color: colors.good },
                (usernameStatus === 'taken' || usernameStatus === 'invalid') && { color: colors.bad },
              ]}
            >
              {USERNAME_MESSAGE[usernameStatus]}
            </Text>
          </>
        )}

        {step.kind === 'note' && (
          <View style={styles.note}>
            <Text style={styles.noteEmoji}>{step.emoji}</Text>
            <Text style={[styles.title, styles.center]}>{step.title}</Text>
            <Text style={[styles.hint, styles.center, styles.noteBody]}>{step.body(answers)}</Text>
          </View>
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

        {step.kind === 'notifications' && (
          <PermissionPitch
            icon="bell.badge.fill"
            title="Stay on top of your kit"
            body="Baddies can remind you before your opened products expire, so you never put old mascara near your eyes."
            points={['A heads-up before products expire', 'Only about your own kit, never spam', 'Change it anytime in Settings']}
          />
        )}

        {step.kind === 'photos' && (
          <PermissionPitch
            icon="camera.fill"
            title="Use your camera & photos"
            body="Take or choose a selfie to try on looks and see step-by-step makeup on your own face, and add progress pics to your skincare history."
            points={[
              'Photos stay on your phone unless you use AI try-on',
              'We never post anything for you',
              'Change it anytime in Settings',
            ]}
          />
        )}

        {step.kind === 'selfie' && (
          <>
            <Text style={styles.title}>Add a photo of your face</Text>
            <Text style={styles.hint}>
              We’ll use it to show looks and step-by-step makeup on you. Face the camera in good light, hair off your face.
            </Text>
            <View style={styles.selfieFrame}>
              {selfieUri ? (
                <Image source={{ uri: selfieUri }} style={styles.selfieImg} resizeMode="cover" />
              ) : (
                <View style={styles.selfieEmpty}>
                  <SymbolView name="face.smiling" size={56} tintColor={colors.tertiary} fallback={<Text style={{ fontSize: 52 }}>🙂</Text>} />
                  <Text style={styles.selfieEmptyText}>No photo yet</Text>
                </View>
              )}
            </View>
            <View style={styles.selfieBtns}>
              <Pressable
                style={[styles.selfieBtn, styles.selfieBtnPrimary]}
                onPress={() => chooseSelfie('camera')}
                disabled={asking}
                accessibilityRole="button"
              >
                <Text style={[styles.selfieBtnText, { color: '#fff' }]}>{selfieUri ? 'Retake' : 'Take a selfie'}</Text>
              </Pressable>
              <Pressable style={styles.selfieBtn} onPress={() => chooseSelfie('library')} disabled={asking} accessibilityRole="button">
                <Text style={styles.selfieBtnText}>Upload a photo</Text>
              </Pressable>
            </View>
            <Text style={styles.permFine}>Your photo stays on your phone unless you use AI try-on.</Text>
          </>
        )}

        {step.kind === 'consent' && (
          <>
            <Text style={styles.title}>Your data, your call</Text>
            <Text style={styles.hint}>Here’s what Baddies collects and why. Please review before you continue.</Text>
            <View style={styles.dataList}>
              <DataRow icon="person.crop.circle" title="Account" body="Your email and sign-in, to keep your account secure." />
              <DataRow
                icon="list.bullet.clipboard"
                title="Your answers"
                body="Skin type, undertone and preferences, to recommend products and looks."
              />
              <DataRow
                icon="photo.on.rectangle"
                title="Photos you choose"
                body="Saved on your phone. Only sent for AI try-on if you allow it below."
              />
              <DataRow
                icon="creditcard"
                title="Subscription status"
                body="Whether you’re subscribed, confirmed with Apple. We never see your card."
              />
            </View>

            <Checkbox
              on={aiConsent}
              onToggle={() => setAiConsent((v) => !v)}
              label="Allow AI try-on: send the selfies I pick to Higgsfield (our AI provider) to create makeup previews. Optional, and you can change it later."
            />
            <Checkbox
              on={agreed}
              onToggle={() => setAgreed((v) => !v)}
              label={
                <Text style={styles.checkLabel}>
                  I agree to the{' '}
                  <Text style={styles.inlineLink} onPress={() => Linking.openURL(TERMS_URL)}>
                    Terms of Use
                  </Text>
                  {PRIVACY_URL ? (
                    <>
                      {' '}and{' '}
                      <Text style={styles.inlineLink} onPress={() => Linking.openURL(PRIVACY_URL)}>
                        Privacy Policy
                      </Text>
                    </>
                  ) : (
                    ' and Privacy Policy'
                  )}
                  , and to Baddies processing the data above. (Required)
                </Text>
              }
            />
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
                    {o.emoji && <Text style={styles.optionEmoji}>{o.emoji}</Text>}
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
        <Pressable
          style={[styles.cta, (!canContinue || asking) && styles.ctaOff]}
          disabled={!canContinue || asking}
          onPress={next}
        >
          <Text style={styles.ctaText}>{ctaLabel}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

function PermissionPitch({
  icon, title, body, points,
}: { icon: SymbolViewProps['name']; title: string; body: string; points: string[] }) {
  return (
    <View>
      <View style={styles.permIcon}>
        <SymbolView name={icon} size={38} tintColor={colors.rose} fallback={<Text style={{ fontSize: 36 }}>🔔</Text>} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>{body}</Text>
      <View style={styles.permPoints}>
        {points.map((p) => (
          <View key={p} style={styles.permPoint}>
            <Text style={styles.permCheck}>✓</Text>
            <Text style={styles.permPointText}>{p}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.permFine}>Next, your phone will ask for permission.</Text>
    </View>
  );
}

function DataRow({ icon, title, body }: { icon: SymbolViewProps['name']; title: string; body: string }) {
  return (
    <View style={styles.dataRow}>
      <View style={styles.dataIcon}>
        <SymbolView name={icon} size={18} tintColor={colors.rose} fallback={<Text>•</Text>} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.dataTitle}>{title}</Text>
        <Text style={styles.dataBody}>{body}</Text>
      </View>
    </View>
  );
}

function Checkbox({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: React.ReactNode }) {
  return (
    <Pressable
      style={styles.checkRow}
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
    >
      <View style={[styles.box, on && styles.boxOn]}>{on && <Text style={styles.boxMark}>✓</Text>}</View>
      {typeof label === 'string' ? <Text style={styles.checkLabel}>{label}</Text> : <View style={styles.flex}>{label}</View>}
    </Pressable>
  );
}

const BUILD_DURATION = 9000;

/** The longer "building your plan" screen: a counter to 100%, a checklist, rotating tips, then onFinished. */
function Building({ answers, onFinished }: { answers: Answers; onFinished: () => void }) {
  const [progress] = useState(() => new Animated.Value(0));
  const [pct, setPct] = useState(0);
  // The parent passes a new onFinished on every render; keep the latest in a ref so the
  // animation below starts exactly once instead of restarting on each re-render.
  const onFinishedRef = useRef(onFinished);
  useEffect(() => {
    onFinishedRef.current = onFinished;
  });

  const tone = (answers.undertone as string) || 'neutral';
  const skin = (answers.skinType as string) || 'normal';
  const steps = [
    'Mapping your face photo',
    `Analyzing your ${skin === 'combo' ? 'combination' : skin} skin`,
    `Matching shades to your ${tone} undertone`,
    'Choosing coverage and finish',
    'Filtering products by your budget',
    'Picking looks for your skill level',
    'Writing your step-by-step guides',
  ];
  const tips = [
    'Tip: apply foundation in thin layers. You can always add more.',
    'Tip: match foundation on your jawline, not your hand.',
    'Tip: blush placed higher on the cheeks gives a lifted look.',
    'Tip: replace mascara every 3 months.',
  ];
  const tip = tips[Math.min(tips.length - 1, Math.floor((pct / 100) * tips.length))];

  useEffect(() => {
    const id = progress.addListener(({ value }) => setPct(Math.round(value * 100)));
    // Fast start, a slower middle, then a quick finish feels like real work happening.
    const animation = Animated.sequence([
      Animated.timing(progress, { toValue: 0.35, duration: BUILD_DURATION * 0.25, easing: Easing.out(Easing.quad), useNativeDriver: false }),
      Animated.timing(progress, { toValue: 0.8, duration: BUILD_DURATION * 0.55, easing: Easing.inOut(Easing.sin), useNativeDriver: false }),
      Animated.timing(progress, { toValue: 1, duration: BUILD_DURATION * 0.2, easing: Easing.in(Easing.quad), useNativeDriver: false }),
    ]);
    let timer: ReturnType<typeof setTimeout> | undefined;
    animation.start(({ finished }) => {
      if (finished) timer = setTimeout(() => onFinishedRef.current(), 600);
    });
    return () => {
      animation.stop();
      clearTimeout(timer);
      progress.removeListener(id);
    };
  }, [progress]);

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={styles.building}>
      <Text style={styles.pct}>{pct}%</Text>
      <Text style={styles.buildTitle}>{pct < 100 ? 'Creating your personal plan' : 'Your plan is ready!'}</Text>
      <View style={styles.buildTrack}>
        <Animated.View style={[styles.buildFill, { width }]} />
      </View>
      <View style={styles.buildList}>
        {steps.map((label, i) => {
          const done = pct >= ((i + 1) / steps.length) * 100 - 1;
          const active = !done && pct >= (i / steps.length) * 100;
          return (
            <View key={label} style={styles.buildRow}>
              <View style={[styles.buildDot, done && styles.buildDotOn]}>
                {done && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <Text style={[styles.buildLabel, (done || active) && styles.buildLabelOn]}>{label}</Text>
            </View>
          );
        })}
      </View>
      <View style={styles.tipCard}>
        <Text style={styles.tipText}>{tip}</Text>
      </View>
    </View>
  );
}

const PILL_BG = '#F3EDEF';

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 8, paddingBottom: 4 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: PILL_BG, alignItems: 'center', justifyContent: 'center' },
  backBtnPlaceholder: { width: 40, height: 40 },
  backText: { fontSize: 22, color: colors.ink, fontWeight: '600' },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: PILL_BG, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2, backgroundColor: colors.ink },
  body: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 32 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  hint: { color: colors.muted, fontSize: 16, lineHeight: 22, marginTop: 10 },
  options: { marginTop: 28, gap: 12 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: PILL_BG,
    borderRadius: 18, paddingHorizontal: 20, paddingVertical: 18,
  },
  optionEmoji: { fontSize: 22 },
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
  usernameBox: { flexDirection: 'row', alignItems: 'center' },
  at: { fontSize: 18, color: colors.muted, marginRight: 2 },
  usernameInput: { flex: 1, fontSize: 18, color: colors.ink, padding: 0 },
  usernameStatus: { fontSize: 14, color: colors.muted, marginTop: 8 },
  error: { color: colors.bad, fontSize: 14, marginTop: 8 },
  footer: { paddingHorizontal: 24, paddingTop: 10, paddingBottom: 16 },
  cta: { backgroundColor: colors.ink, borderRadius: 999, height: 58, alignItems: 'center', justifyContent: 'center' },
  ctaOff: { backgroundColor: '#CFC4C8' },
  ctaText: { color: '#fff', fontWeight: '700', fontSize: 17 },

  // Encouragement
  note: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingBottom: 40 },
  noteEmoji: { fontSize: 64, marginBottom: 16 },
  noteBody: { fontSize: 17, lineHeight: 25 },

  // Permissions
  permIcon: {
    width: 88, height: 88, borderRadius: 26, backgroundColor: colors.roseSoft, alignItems: 'center',
    justifyContent: 'center', marginBottom: 24,
  },
  permPoints: { marginTop: 24, gap: 12 },
  permPoint: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  permCheck: { color: colors.good, fontWeight: '800', fontSize: 16 },
  permPointText: { flex: 1, fontSize: 16, color: colors.ink },
  permFine: { color: colors.muted, fontSize: 13, marginTop: 28 },

  // Selfie
  selfieFrame: {
    marginTop: 20, alignSelf: 'center', width: '58%', aspectRatio: 3 / 4, borderRadius: 24, overflow: 'hidden',
    backgroundColor: PILL_BG,
  },
  selfieImg: { width: '100%', height: '100%' },
  selfieEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  selfieEmptyText: { color: colors.muted, fontWeight: '600' },
  selfieBtns: { flexDirection: 'row', gap: 10, marginTop: 20 },
  selfieBtn: {
    flex: 1, height: 50, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: PILL_BG,
  },
  selfieBtnPrimary: { backgroundColor: colors.rose },
  selfieBtnText: { fontSize: 16, fontWeight: '700', color: colors.ink },

  // Consent
  dataList: { marginTop: 22, gap: 14, backgroundColor: PILL_BG, borderRadius: 18, padding: 16 },
  dataRow: { flexDirection: 'row', gap: 12 },
  dataIcon: {
    width: 34, height: 34, borderRadius: 10, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
  },
  dataTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  dataBody: { fontSize: 14, lineHeight: 19, color: colors.muted, marginTop: 2 },
  checkRow: { flexDirection: 'row', gap: 12, marginTop: 18, alignItems: 'flex-start' },
  box: {
    width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: '#D8CDD1', alignItems: 'center',
    justifyContent: 'center', marginTop: 1,
  },
  boxOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  boxMark: { color: '#fff', fontWeight: '800', fontSize: 13 },
  checkLabel: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink },
  inlineLink: { color: colors.rose, fontWeight: '700' },

  // Building
  building: { flex: 1, paddingHorizontal: 32, justifyContent: 'center' },
  pct: { fontSize: 72, fontWeight: '800', color: colors.ink, textAlign: 'center', letterSpacing: -2 },
  buildTitle: { fontSize: 22, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 4 },
  buildTrack: { height: 8, borderRadius: 4, backgroundColor: PILL_BG, marginTop: 28, overflow: 'hidden' },
  buildFill: { height: '100%', borderRadius: 4, backgroundColor: colors.rose },
  buildList: { marginTop: 32, gap: 14 },
  buildRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  buildDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: PILL_BG, alignItems: 'center', justifyContent: 'center' },
  buildDotOn: { backgroundColor: colors.roseSoft },
  buildLabel: { fontSize: 16, color: colors.muted, fontWeight: '500' },
  buildLabelOn: { color: colors.ink, fontWeight: '600' },
  tipCard: { marginTop: 32, backgroundColor: colors.roseSoft, borderRadius: 16, padding: 16 },
  tipText: { color: colors.ink, fontSize: 15, lineHeight: 21, textAlign: 'center' },
});
