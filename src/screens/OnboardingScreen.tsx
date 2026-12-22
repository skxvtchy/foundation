import { requireOptionalNativeModule } from 'expo';
import * as ImagePicker from 'expo-image-picker';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Image, ImageSourcePropType, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { cleanUsername } from '../components/Avatar';
import { BirthdayPicker } from '../components/BirthdayPicker';
import { EdgeSwipeBack } from '../components/EdgeSwipeBack';
import { GlassIconButton } from '../components/GlassIconButton';
import { FadeIn, PressableScale, Pulse } from '../components/Motion';
import { isValidCode, normalizeCode } from '../referral';
import { AFTER_PHOTO, BEFORE_PHOTO } from '../data/beforeAfter';
import { Profile } from '../data/products';
import { openLegal } from '../legal';
import { pickPhoto, savePhoto } from '../photos';
import { requestReminderPermission } from '../reminders';
import { createStyles, useTheme } from '../theme';
import { USERNAME_MESSAGE, useUsernameCheck } from '../useUsernameCheck';
import { SignInScreen } from './SignInScreen';

type Icon = SymbolViewProps['name'];

type Option = { label: string; sub?: string; value: string; icon?: Icon; images?: ImageSourcePropType[] };

// Close-up skin swatches across light, medium and deep tones.
const SKIN_IMAGES: Record<string, ImageSourcePropType[]> = {
  oily: [require('../../assets/skin/oily-light.jpg'), require('../../assets/skin/oily-medium.jpg'), require('../../assets/skin/oily-deep.jpg')],
  dry: [require('../../assets/skin/dry-light.jpg'), require('../../assets/skin/dry-medium.jpg'), require('../../assets/skin/dry-deep.jpg')],
  combo: [require('../../assets/skin/combo-light.jpg'), require('../../assets/skin/combo-medium.jpg'), require('../../assets/skin/combo-deep.jpg')],
  normal: [require('../../assets/skin/normal-light.jpg'), require('../../assets/skin/normal-medium.jpg'), require('../../assets/skin/normal-deep.jpg')],
};

export type AnswerKey =
  | 'gender' | 'race' | 'source' | 'triedOther'
  | 'goals' | 'skill' | 'frequency' | 'skinType' | 'undertone' | 'concerns' | 'coverage' | 'budget';

export type Question = {
  key: AnswerKey;
  title: string;
  hint?: string;
  multi?: boolean;
  options: Option[];
};

export const Q: Record<AnswerKey, Question> = {
  gender: {
    key: 'gender',
    title: 'Choose your gender',
    hint: 'This will be used to personalize your plan.',
    options: [
      { label: 'Female', value: 'female' },
      { label: 'Male', value: 'male' },
      { label: 'Other', value: 'other' },
      { label: 'Prefer not to say', value: 'unsaid' },
    ],
  },
  race: {
    key: 'race',
    title: 'What’s your race or ethnicity?',
    hint: 'Optional. Pick all that apply. Your answer stays on this phone.',
    multi: true,
    options: [
      { label: 'Asian', value: 'asian' },
      { label: 'Black or African descent', value: 'black' },
      { label: 'Hispanic or Latino', value: 'hispanic' },
      { label: 'Middle Eastern or North African', value: 'mena' },
      { label: 'Native American or Alaska Native', value: 'native' },
      { label: 'Pacific Islander', value: 'pacific' },
      { label: 'South Asian', value: 'south-asian' },
      { label: 'White', value: 'white' },
      { label: 'Other', value: 'other' },
    ],
  },
  source: {
    key: 'source',
    title: 'Where did you hear about us?',
    options: [
      { icon: { ios: 'music.note', android: 'music_note', web: 'music_note' }, label: 'TikTok', value: 'tiktok' },
      { icon: { ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }, label: 'Instagram', value: 'instagram' },
      { icon: { ios: 'play.rectangle.fill', android: 'smart_display', web: 'smart_display' }, label: 'YouTube', value: 'youtube' },
      { icon: { ios: 'person.2.fill', android: 'group', web: 'group' }, label: 'Friend or family', value: 'friend' },
      { icon: { ios: 'apple.logo', android: 'storefront', web: 'storefront' }, label: 'App Store', value: 'app-store' },
      { icon: { ios: 'magnifyingglass', android: 'search', web: 'search' }, label: 'Google', value: 'google' },
      { icon: { ios: 'bubble.left.fill', android: 'chat_bubble', web: 'chat_bubble' }, label: 'Other', value: 'other' },
    ],
  },
  triedOther: {
    key: 'triedOther',
    title: 'Have you tried other makeup or beauty apps?',
    options: [
      { icon: { ios: 'hand.thumbsup.fill', android: 'thumb_up', web: 'thumb_up' }, label: 'Yes', value: 'yes' },
      { icon: { ios: 'hand.thumbsdown.fill', android: 'thumb_down', web: 'thumb_down' }, label: 'No', value: 'no' },
    ],
  },
  goals: {
    key: 'goals',
    title: 'What would you like to accomplish?',
    hint: 'Pick all that apply.',
    multi: true,
    options: [
      { icon: { ios: 'paintpalette.fill', android: 'palette', web: 'palette' }, label: 'Find my perfect shades', value: 'shades' },
      { icon: { ios: 'book.fill', android: 'menu_book', web: 'menu_book' }, label: 'Learn makeup step by step', value: 'learn' },
      { icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }, label: 'Try new looks on my face', value: 'looks' },
      { icon: { ios: 'bag.fill', android: 'shopping_bag', web: 'shopping_bag' }, label: 'Build a kit that works for me', value: 'kit' },
      { icon: { ios: 'chart.line.uptrend.xyaxis', android: 'trending_up', web: 'trending_up' }, label: 'Track my glow-up', value: 'track' },
    ],
  },
  skill: {
    key: 'skill',
    title: 'How much makeup experience do you have?',
    options: [
      { icon: { ios: 'leaf.fill', android: 'eco', web: 'eco' }, label: 'Brand new', sub: 'I’ve barely used makeup', value: 'new' },
      { icon: { ios: 'paintbrush.pointed.fill', android: 'brush', web: 'brush' }, label: 'Some', sub: 'I do the basics', value: 'some' },
      { icon: { ios: 'crown.fill', android: 'workspace_premium', web: 'workspace_premium' }, label: 'Confident', sub: 'I want to level up', value: 'confident' },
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
  /** Signed in already (or skipped in development). When false, onboarding ends by creating the account. */
  signedIn: boolean;
  /**
   * Called with every answer on reaching the account step, before the account exists. When set, the
   * caller finishes onboarding once the account signs in, instead of this screen.
   */
  onDraft?: (result: OnboardingResult) => void;
  /** Development builds only: open on this step. */
  startAt?: string;
};

type Step =
  | { kind: 'email' }
  | { kind: 'name' }
  | { kind: 'username' }
  | { kind: 'birthday' }
  | { kind: 'question'; q: Question }
  | { kind: 'note'; icon: Icon; title: string | ((a: Answers) => string); body: (a: Answers) => string }
  | { kind: 'beforeAfter' }
  | { kind: 'thanks' }
  | { kind: 'rate' }
  | { kind: 'plan' }
  | { kind: 'account' }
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

/**
 * First-run flow: about you → questions with short encouragement screens → thanks → notifications →
 * rating → invite code → photos → consent → scan → your plan → selfie → create account.
 */
function firstRunSteps(askEmail: boolean, askAccount: boolean): Step[] {
  return [
    ...(askEmail ? [{ kind: 'email' } as const] : []),
    { kind: 'name' },
    { kind: 'username' },
    { kind: 'question', q: Q.gender },
    { kind: 'question', q: Q.race },
    { kind: 'birthday' },
    { kind: 'question', q: Q.source },
    { kind: 'question', q: Q.triedOther },
    {
      kind: 'note',
      icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
      title: (a) => (a.triedOther === 'yes' ? 'Baddies is different' : 'You’re starting in the right place'),
      body: () =>
        'Baddies shows every look on your own face first, with the shades that suit your skin, so you know it works before you buy a thing.',
    },
    { kind: 'beforeAfter' },
    { kind: 'question', q: Q.goals },
    { kind: 'question', q: Q.skill },
    {
      kind: 'note',
      icon: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
      title: 'You’re in the right place',
      body: (a) => SKILL_NOTE[a.skill as string] ?? SKILL_NOTE.some,
    },
    { kind: 'question', q: Q.frequency },
    { kind: 'question', q: Q.skinType },
    { kind: 'question', q: Q.undertone },
    {
      kind: 'note',
      icon: { ios: 'paintpalette.fill', android: 'palette', web: 'palette' },
      title: 'Undertone is the secret',
      body: () =>
        'The right undertone is why some shades look like “you” and others look off. We’ll filter every product and look by yours.',
    },
    { kind: 'question', q: Q.concerns },
    { kind: 'question', q: Q.coverage },
    { kind: 'question', q: Q.budget },
    { kind: 'thanks' },
    { kind: 'notifications' },
    { kind: 'rate' },
    { kind: 'referral' },
    { kind: 'photos' },
    { kind: 'consent' },
    { kind: 'building' },
    { kind: 'plan' },
    // The photo comes last, just before the account.
    { kind: 'selfie' },
    ...(askAccount ? [{ kind: 'account' } as const] : []),
  ];
}

/** Onboarding pacing: each step eases in, then its options follow one by one. */
const STEP_FADE = 700;
const ITEM_FADE = 560;
const STAGGER_START = 220;
const STAGGER = 90;
/** Steps with a text box that opens the keyboard. */
const TEXT_STEPS = new Set<Step['kind']>(['email', 'name', 'username', 'referral']);

/** Must be at least this old to use Baddies. */
const MIN_AGE = 13;
const ageOn = (birth: Date, today = new Date()) =>
  today.getFullYear() - birth.getFullYear() -
  (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate()) ? 1 : 0);
const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Editing from Profile: just the questions. */
function editSteps(askEmail: boolean): Step[] {
  return [
    ...(askEmail ? [{ kind: 'email' } as const] : []),
    ...(['gender', 'race', 'goals', 'skill', 'frequency', 'skinType', 'undertone', 'concerns', 'coverage', 'budget'] as const).map(
      (k) => ({ kind: 'question' as const, q: Q[k] }),
    ),
  ];
}

export function OnboardingScreen({ initial, onDone, onCancel, defaultEmail, signedIn, onDraft, startAt }: Props) {
  const { colors } = useTheme();
  const styles = useStyles();
  const editing = !!initial;
  // Signed out: the email comes from the account they create at the end.
  const askEmail = signedIn && !defaultEmail;
  const [steps] = useState(() => (editing ? editSteps(askEmail) : firstRunSteps(askEmail, !signedIn)));
  const [firstName, setFirstName] = useState(initial?.firstName ?? '');
  const [birthDate, setBirthDate] = useState(() =>
    initial?.birthDate ? new Date(`${initial.birthDate}T12:00:00`) : new Date(2000, 0, 1),
  );
  const oldEnough = ageOn(birthDate) >= MIN_AGE;
  // Development only: start at a given step (foundation://onboarding?step=selfie) to check one screen.
  const [idx, setIdx] = useState(() => (__DEV__ && startAt ? Math.max(0, steps.findIndex((s) => s.kind === startAt)) : 0));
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
          gender: initial.gender ?? '',
          race: initial.race ?? [],
          goals: initial.goals ?? [],
          skill: initial.skill,
          frequency: initial.frequency ?? '',
          skinType: initial.skinType,
          undertone: initial.undertone,
          concerns: initial.concerns,
          coverage: initial.coverage,
          budget: String(initial.budget),
        }
      : { goals: [], concerns: [], race: [] },
  );

  const step = steps[idx];
  // The bar covers every step before the building screen.
  const progressSteps: Step[] = steps.filter((s) => !['building', 'plan', 'account'].includes(s.kind));
  const progressIdx = progressSteps.indexOf(step);
  const emailOk = isValidEmail(email);
  const codeNorm = normalizeCode(code);
  const codeOk = codeNorm === '' || isValidCode(codeNorm);
  const q = step.kind === 'question' ? step.q : null;
  const value = q ? answers[q.key] : undefined;
  const isLast = idx === steps.length - 1;

  const result = (): OnboardingResult => ({
      remindersOn,
      profile: {
        email: (defaultEmail ?? email).trim().toLowerCase(),
        ...(firstName.trim() ? { firstName: firstName.trim() } : {}),
        ...(answers.gender ? { gender: answers.gender as string } : {}),
        ...((answers.race as string[]).length ? { race: answers.race as string[] } : {}),
        ...(editing && !initial?.birthDate ? {} : { birthDate: isoDate(birthDate) }),
        ...(answers.source ? { heardFrom: answers.source as string } : (initial?.heardFrom ? { heardFrom: initial.heardFrom } : {})),
        ...(answers.triedOther
          ? { triedOtherApps: answers.triedOther as string }
          : initial?.triedOtherApps ? { triedOtherApps: initial.triedOtherApps } : {}),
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
  const finish = () => onDone(result());

  const canContinue =
    step.kind === 'email'
      ? emailOk
      : step.kind === 'name'
        ? firstName.trim().length > 0
      : step.kind === 'birthday'
        ? oldEnough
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
    if (isLast) return finish();
    // Suggest a username from the email they just typed.
    if (step.kind === 'email' && !username) setUsername(cleanUsername(email.split('@')[0]).slice(0, 24));
    if (step.kind === 'name' && !username) {
      const suggested = cleanUsername(firstName.trim().toLowerCase()).slice(0, 24);
      if (suggested.length >= 3) setUsername(suggested);
    }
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
    if (step.kind === 'rate') {
      // Apple's own rating sheet; it decides whether to show it, and we move on either way.
      return askPermission(async () => {
        // Expo Go has no StoreReview native module; only load it in a real build.
        if (requireOptionalNativeModule('ExpoStoreReview') == null) return;
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const StoreReview: typeof import('expo-store-review') = require('expo-store-review');
        // Open the store's write-a-review page when the store URL is configured (ios.appStoreUrl /
        // android.playStoreUrl in app.json); until then fall back to the in-app rating sheet.
        const url = StoreReview.storeUrl();
        if (url) {
          const reviewUrl = Platform.OS === 'ios' ? `${url}${url.includes('?') ? '&' : '?'}action=write-review` : url;
          await Linking.openURL(reviewUrl);
        } else if (await StoreReview.isAvailableAsync()) {
          await StoreReview.requestReview();
        }
      });
    }
    if (step.kind === 'photos') {
      return askPermission(async () => {
        await ImagePicker.requestCameraPermissionsAsync();
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      });
    }
    advance();
  };

  // Reaching the account step: keep every answer on the phone first, so signing in can't lose them.
  const atAccount = step.kind === 'account';
  const resultRef = useRef(result);
  useEffect(() => {
    resultRef.current = result;
  });
  useEffect(() => {
    if (atAccount) onDraft?.(resultRef.current());
  }, [atAccount, onDraft]);

  // Signed out: the account step ends onboarding as soon as the new account signs in
  // (unless the caller finishes it from the saved draft).
  const accountDone = atAccount && !!defaultEmail && !onDraft;
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });
  useEffect(() => {
    if (accountDone) finishRef.current();
  }, [accountDone]);

  if (step.kind === 'building') return <Building answers={answers} selfieUri={selfieUri} onFinished={advance} />;
  if (step.kind === 'account') return <AccountStep onBack={goBack} />;

  const ctaLabel =
    editing && isLast
      ? 'Save'
      : step.kind === 'plan'
        ? 'Let’s get started!'
      : step.kind === 'referral' && codeNorm === ''
        ? 'Skip'
        : step.kind === 'notifications' || step.kind === 'photos'
          ? 'Continue'
          : step.kind === 'consent'
            ? 'Agree & continue'
            : q?.multi && (value as string[]).length === 0
              ? q.key === 'race' ? 'Prefer not to say' : 'None of these'
              : 'Continue';

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Swipe from the left edge to go back a step (or cancel when editing). */}
      <EdgeSwipeBack enabled={idx > 0 || !!onCancel} onBack={goBack} />
      <View style={styles.header}>
        {idx > 0 || onCancel ? (
          <GlassIconButton
            icon={idx > 0 ? BACK_ICON : CLOSE_ICON}
            onPress={() => (idx > 0 ? setIdx(idx - 1) : onCancel?.())}
            accessibilityLabel={idx > 0 ? 'Back' : 'Cancel'}
            raised
          />
        ) : (
          <View style={styles.backBtnPlaceholder} />
        )}
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${((progressIdx + 1) / progressSteps.length) * 100}%` }]} />
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {/* Keyed on the step so every new screen fades in, with its options staggered below. Steps with a
            text box appear straight away: the keyboard opening mid-fade could leave them invisible. */}
        <FadeIn key={idx} animate={!TEXT_STEPS.has(step.kind)} duration={STEP_FADE} distance={18} style={styles.stepBody}>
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
            <HeroIcon icon={step.icon} />
            <Text style={[styles.title, styles.center]}>{typeof step.title === 'function' ? step.title(answers) : step.title}</Text>
            <Text style={[styles.hint, styles.center, styles.noteBody]}>{step.body(answers)}</Text>
          </View>
        )}

        {step.kind === 'name' && (
          <>
            <Text style={styles.title}>What should we call you?</Text>
            <Text style={styles.hint}>Just your first name is fine.</Text>
            <TextInput
              value={firstName}
              onChangeText={setFirstName}
              onSubmitEditing={next}
              placeholder="First name"
              placeholderTextColor={colors.muted}
              autoCapitalize="words"
              autoComplete="given-name"
              textContentType="givenName"
              returnKeyType="next"
              maxLength={40}
              autoFocus
              style={styles.input}
            />
          </>
        )}

        {step.kind === 'birthday' && (
          <>
            <Text style={styles.title}>When were you born?</Text>
            <Text style={styles.hint}>This will be used to personalize your plan.</Text>
            <View style={styles.birthday}>
              <BirthdayPicker value={birthDate} onChange={setBirthDate} />
            </View>
            {!oldEnough && <Text style={styles.error}>You need to be {MIN_AGE} or older to use Baddies.</Text>}
          </>
        )}

        {step.kind === 'beforeAfter' && (
          <View style={styles.note}>
            <View style={styles.baRow}>
              <BeforeAfterCard label="Before" photo={BEFORE_PHOTO} delay={100} />
              <BeforeAfterCard label="After" photo={AFTER_PHOTO} delay={350} after />
            </View>
            <Text style={[styles.title, styles.center]}>See the difference</Text>
            <Text style={[styles.hint, styles.center, styles.noteBody]}>
              Try each look on your own face, then follow it step by step to get the same result.
            </Text>
          </View>
        )}

        {step.kind === 'thanks' && (
          <View style={styles.note}>
            <HeroIcon icon={{ ios: 'hands.and.sparkles.fill', android: 'volunteer_activism', web: 'volunteer_activism' }} />
            <Text style={[styles.title, styles.center]}>Thank you for trusting us{firstName.trim() ? `, ${firstName.trim()}` : ''}</Text>
            <Text style={[styles.hint, styles.center, styles.noteBody]}>Now let’s personalize Baddies for you…</Text>
            <FadeIn delay={450} duration={ITEM_FADE} style={styles.privacyCard}>
              <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={18} tintColor={colors.rose} />
              <Text style={styles.privacyText}>
                Your privacy and security matter to us. Your answers stay private and are only used to personalize Baddies.
              </Text>
            </FadeIn>
          </View>
        )}

        {step.kind === 'rate' && (
          <View style={styles.note}>
            <Pulse min={0.96} style={styles.stars}>
              {[0, 1, 2, 3, 4].map((i) => (
                <FadeIn key={i} delay={200 + i * 130} duration={ITEM_FADE} distance={8}>
                  <SymbolView name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={38} tintColor={STAR} />
                </FadeIn>
              ))}
            </Pulse>
            <Text style={[styles.title, styles.center]}>Give us a rating</Text>
            <Text style={[styles.hint, styles.center, styles.noteBody]}>
              Baddies is made by a small team for people like you. A quick rating helps others find us.
            </Text>
          </View>
        )}

        {step.kind === 'plan' && <Plan answers={answers} firstName={firstName.trim()} />}

        {step.kind === 'referral' && (
          <>
            <Text style={styles.title}>Enter a referral code</Text>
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
            <Text style={[styles.hint, { marginTop: 18 }]}>Once you’re in, invite 3 friends and your first face scan is free.</Text>
          </>
        )}

        {step.kind === 'notifications' && (
          <PermissionPitch
            icon={{ ios: 'bell.badge.fill', android: 'notifications_active', web: 'notifications_active' }}
            title="Turn on notifications"
            body="A gentle nudge for your routine, a heads-up before opened products expire, and word when you unlock a free face scan."
            points={['Morning and night routine reminders', 'Before your products expire', 'Free scans and rewards, never spam', 'Change it anytime in Settings']}
          />
        )}

        {step.kind === 'photos' && (
          <PermissionPitch
            icon={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }}
            title="Use your camera & photos"
            body="Take or choose a selfie to try on looks and see step-by-step makeup on your own face, and add progress pics to your skincare history."
            points={[
              'Photos stay on your phone unless you allow AI photos',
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
            {/* The frame itself is a button: tap it to take a selfie (or retake one). */}
            <Pressable
              style={[styles.selfieFrame, !selfieUri && styles.selfieFrameEmpty]}
              onPress={() => chooseSelfie('camera')}
              disabled={asking}
              accessibilityRole="button"
              accessibilityLabel={selfieUri ? 'Retake your selfie' : 'Take a selfie'}
            >
              {selfieUri ? (
                <Image source={{ uri: selfieUri }} style={styles.selfieImg} resizeMode="cover" />
              ) : (
                <View style={styles.selfieEmpty}>
                  <View style={styles.selfieIcon}>
                    <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={26} tintColor={colors.rose} />
                  </View>
                  <Text style={styles.selfieEmptyText}>Tap to take a selfie</Text>
                </View>
              )}
            </Pressable>
            <View style={styles.selfieBtns}>
              {/* PressableScale styles its inner view, so the equal widths go on a wrapper. */}
              <View style={styles.selfieBtnWrap}>
                <PressableScale
                  style={[styles.selfieBtn, styles.selfieBtnPrimary]}
                  onPress={() => chooseSelfie('camera')}
                  disabled={asking}
                  accessibilityRole="button"
                >
                  <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={16} tintColor="#fff" />
                  <Text style={[styles.selfieBtnText, { color: '#fff' }]} numberOfLines={1} adjustsFontSizeToFit>{selfieUri ? 'Retake' : 'Camera'}</Text>
                </PressableScale>
              </View>
              <View style={styles.selfieBtnWrap}>
                <PressableScale style={styles.selfieBtn} onPress={() => chooseSelfie('library')} disabled={asking} accessibilityRole="button">
                  <SymbolView name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} size={16} tintColor={colors.ink} />
                  <Text style={styles.selfieBtnText} numberOfLines={1} adjustsFontSizeToFit>Library</Text>
                </PressableScale>
              </View>
            </View>
            <Text style={styles.permFine}>{aiConsent ? 'Only sent to our AI provider if you run your glow-up scan.' : 'Your photo stays on your phone unless you allow AI photos.'}</Text>
          </>
        )}

        {step.kind === 'consent' && (
          <>
            <Text style={styles.title}>Your data, your call</Text>
            <Text style={styles.hint}>Here’s what Baddies collects and why. Please review before you continue.</Text>
            <View style={styles.dataList}>
              <DataRow icon={{ ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' }} title="Account" body="Your email and sign-in, to keep your account secure." />
              <DataRow
                icon={{ ios: 'list.bullet.clipboard', android: 'assignment', web: 'assignment' }}
                title="Your answers"
                body="Skin type, undertone and preferences, to recommend products and looks."
              />
              <DataRow
                icon={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }}
                title="Photos you choose"
                body="Saved on your phone. Only sent for AI photos (your glow-up and try-on) if you allow it below."
              />
              <DataRow
                icon={{ ios: 'creditcard', android: 'credit_card', web: 'credit_card' }}
                title="Subscription status"
                body="Whether you’re subscribed, confirmed with Apple. We never see your card."
              />
            </View>

            <Checkbox
              on={aiConsent}
              onToggle={() => setAiConsent((v) => !v)}
              label="Allow AI photos: when I run a glow-up scan or a makeup look, send the selfie I use to our third-party AI provider to create it. Optional, and you can change it later."
            />
            <Checkbox
              on={agreed}
              onToggle={() => setAgreed((v) => !v)}
              label={
                <Text style={styles.checkLabel}>
                  I agree to the{' '}
                  <Text style={styles.inlineLink} onPress={() => openLegal('terms')}>
                    Terms of Use
                  </Text>
                  {' '}and{' '}
                  <Text style={styles.inlineLink} onPress={() => openLegal('privacy')}>
                    Privacy Policy
                  </Text>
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
              {q.options.map((o, i) => {
                const on = q.multi ? ((value as string[]) ?? []).includes(o.value) : value === o.value;
                const a11y = {
                  accessibilityRole: q.multi ? ('checkbox' as const) : ('radio' as const),
                  accessibilityState: q.multi ? { checked: on } : { selected: on },
                  accessibilityLabel: o.sub ? `${o.label}, ${o.sub}` : o.label,
                };
                if (o.images) {
                  return (
                    <FadeIn key={o.value} delay={STAGGER_START + i * STAGGER} duration={ITEM_FADE}>
                    <PressableScale scaleTo={0.98} style={[styles.imageCard, on && styles.optionOn]} onPress={() => select(o.value)} {...a11y}>
                      <View style={styles.imageRow}>
                        {o.images.map((src, i) => (
                          <Image key={i} source={src} style={styles.swatch} />
                        ))}
                      </View>
                      <View style={styles.imageCardText}>
                        <Text style={[styles.optionLabel, on && styles.textOn]}>{o.label}</Text>
                        {o.sub && <Text style={[styles.optionSub, on && styles.subOn]}>{o.sub}</Text>}
                      </View>
                    </PressableScale>
                    </FadeIn>
                  );
                }
                return (
                  <FadeIn key={o.value} delay={STAGGER_START + i * STAGGER} duration={ITEM_FADE}>
                  <PressableScale scaleTo={0.98} style={[styles.option, on && styles.optionOn]} onPress={() => select(o.value)} {...a11y}>
                    {o.icon && (
                      <View style={[styles.optionIcon, on && styles.optionIconOn]}>
                        <SymbolView name={o.icon} size={20} tintColor={on ? '#fff' : colors.rose} />
                      </View>
                    )}
                    <View style={styles.flex}>
                      <Text style={[styles.optionLabel, on && styles.textOn]}>{o.label}</Text>
                      {o.sub && <Text style={[styles.optionSub, on && styles.subOn]}>{o.sub}</Text>}
                    </View>
                    {q.multi ? (
                      <View style={[styles.check, on && styles.checkOn]}>
                        {on && <SymbolView name={CHECK_ICON} size={13} weight="bold" tintColor={colors.inverse} />}
                      </View>
                    ) : (
                      <View style={[styles.radio, on && styles.radioOn]}>{on && <View style={styles.radioDot} />}</View>
                    )}
                  </PressableScale>
                  </FadeIn>
                );
              })}
            </View>
          </>
        )}
        </FadeIn>
      </ScrollView>

      <View style={styles.footer}>
        <PressableScale
          style={[styles.cta, (!canContinue || asking) && styles.ctaOff]}
          disabled={!canContinue || asking}
          onPress={next}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canContinue || asking }}
        >
          <Text style={styles.ctaText}>{ctaLabel}</Text>
        </PressableScale>
      </View>
    </KeyboardAvoidingView>
  );
}

const BACK_ICON: Icon = { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' };
const CLOSE_ICON: Icon = { ios: 'xmark', android: 'close', web: 'close' };
const CHECK_ICON: Icon = { ios: 'checkmark', android: 'check', web: 'check' };
const STAR = '#F5B301';

/** A big icon in a soft rose tile, gently pulsing: the hero of the encouragement screens. */
function HeroIcon({ icon }: { icon: Icon }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <Pulse min={0.94} style={styles.heroIcon}>
      <SymbolView name={icon} size={44} tintColor={colors.rose} />
    </Pulse>
  );
}

function PermissionPitch({
  icon, title, body, points,
}: { icon: Icon; title: string; body: string; points: string[] }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View>
      <Pulse min={0.94} style={styles.permIcon}>
        <SymbolView name={icon} size={38} tintColor={colors.rose} />
      </Pulse>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.hint}>{body}</Text>
      <View style={styles.permPoints}>
        {points.map((p, i) => (
          <FadeIn key={p} delay={300 + i * 120} duration={ITEM_FADE} style={styles.permPoint}>
            <SymbolView name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }} size={20} tintColor={colors.good} />
            <Text style={styles.permPointText}>{p}</Text>
          </FadeIn>
        ))}
      </View>
      <Text style={styles.permFine}>Next, your phone will ask for permission.</Text>
    </View>
  );
}

function DataRow({ icon, title, body }: { icon: Icon; title: string; body: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.dataRow}>
      <View style={styles.dataIcon}>
        <SymbolView name={icon} size={18} tintColor={colors.rose} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.dataTitle}>{title}</Text>
        <Text style={styles.dataBody}>{body}</Text>
      </View>
    </View>
  );
}

function Checkbox({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: React.ReactNode }) {
  const styles = useStyles();
  return (
    <Pressable
      style={styles.checkRow}
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
    >
      <View style={[styles.box, on && styles.boxOn]}>
        {on && <SymbolView name={CHECK_ICON} size={13} weight="bold" tintColor="#fff" />}
      </View>
      {typeof label === 'string' ? <Text style={styles.checkLabel}>{label}</Text> : <View style={styles.flex}>{label}</View>}
    </Pressable>
  );
}

/** Last onboarding step when signed out: create the account (the route finishes once signed in). */
function AccountStep({ onBack }: { onBack: () => void }) {
  return <SignInScreen embedded={{ onBack }} />;
}

/** The personalized routine shown after the scan, built from their answers. */
function Plan({ answers, firstName }: { answers: Answers; firstName: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const skin = (answers.skinType as string) || 'normal';
  const tone = (answers.undertone as string) || 'neutral';
  const coverage = (answers.coverage as string) || 'medium';
  const concerns = (answers.concerns as string[]) ?? [];
  const steps: { icon: Icon; title: string; body: string }[] = [
    {
      icon: { ios: 'drop.fill', android: 'water_drop', web: 'water_drop' },
      title: 'Prep',
      body: {
        oily: 'An oil-free primer keeps shine away all day.',
        dry: 'A hydrating primer so your base never clings to dry patches.',
        combo: 'A mattifying primer on your T-zone only.',
        normal: 'A light primer for a smooth, even base.',
      }[skin] ?? 'A light primer for a smooth, even base.',
    },
    {
      icon: { ios: 'paintbrush.fill', android: 'brush', web: 'brush' },
      title: 'Base',
      body: `${{ light: 'A skin tint', medium: 'A buildable foundation', full: 'A full-coverage foundation' }[coverage] ?? 'A buildable foundation'} in a ${tone} shade, matched to your undertone.`,
    },
    {
      icon: { ios: 'eye.fill', android: 'visibility', web: 'visibility' },
      title: 'Conceal',
      body: concerns.includes('dark-circles')
        ? 'A peach corrector under your eyes, then concealer on top.'
        : concerns.includes('redness')
          ? 'A green-tinted corrector on redness before concealer.'
          : concerns.includes('acne')
            ? 'Spot-conceal breakouts with a small brush.'
            : 'Concealer only where you need it.',
    },
    {
      icon: { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
      title: 'Color',
      body: {
        cool: 'Berry and rose blush with cool pink lips.',
        warm: 'Peach and coral blush with warm nude lips.',
        neutral: 'Dusty rose blush with soft mauve lips.',
      }[tone] ?? 'Dusty rose blush with soft mauve lips.',
    },
    {
      icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
      title: 'Set',
      body:
        skin === 'oily' || skin === 'combo'
          ? 'Powder on your T-zone, then setting spray.'
          : skin === 'dry'
            ? 'Skip heavy powder; a dewy setting spray instead.'
            : 'A light dusting of powder where you crease.',
    },
  ];
  const skinLabel = skin === 'combo' ? 'Combination' : skin[0].toUpperCase() + skin.slice(1);
  return (
    <View>
      <Pulse min={0.94} style={styles.planBadge}>
        <SymbolView name={CHECK_ICON} size={24} weight="bold" tintColor="#fff" />
      </Pulse>
      <Text style={[styles.title, styles.center]}>
        {firstName ? `${firstName}, your` : 'Your'} step-by-step makeup plan is ready!
      </Text>
      <View style={styles.planChips}>
        {[`${skinLabel} skin`, `${tone[0].toUpperCase()}${tone.slice(1)} undertone`, `${coverage[0].toUpperCase()}${coverage.slice(1)} coverage`].map((c) => (
          <View key={c} style={styles.planChip}>
            <Text style={styles.planChipText}>{c}</Text>
          </View>
        ))}
      </View>
      <View style={styles.planList}>
        {steps.map((st, i) => (
          <FadeIn key={st.title} delay={300 + i * 120} duration={ITEM_FADE} style={styles.planRow}>
            <View style={styles.planNum}>
              <Text style={styles.planNumText}>{i + 1}</Text>
            </View>
            <View style={styles.flex}>
              <View style={styles.planRowHead}>
                <SymbolView name={st.icon} size={14} tintColor={colors.rose} />
                <Text style={styles.planStepTitle}>{st.title}</Text>
              </View>
              <Text style={styles.planStepBody}>{st.body}</Text>
            </View>
          </FadeIn>
        ))}
      </View>
      <Text style={styles.permFine}>Every step comes with a guide shown on your own face.</Text>
    </View>
  );
}

const BUILD_DURATION = 9000;

/** The longer "building your plan" screen: a counter to 100%, a checklist, rotating tips, then onFinished. */
function Building({ answers, selfieUri, onFinished }: { answers: Answers; selfieUri?: string; onFinished: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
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
    'Scanning your face',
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

  // A glowing line sweeps up and down over their selfie while the plan builds.
  const [scan] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scan, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(scan, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scan]);
  const scanY = scan.interpolate({ inputRange: [0, 1], outputRange: [0, SCAN_H - 4] });

  const width = progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <ScrollView contentContainerStyle={styles.building} bounces={false}>
      {selfieUri && (
        <View style={styles.scanFrame}>
          <Image source={{ uri: selfieUri }} style={styles.scanImg} resizeMode="cover" />
          {pct < 100 && <Animated.View style={[styles.scanLine, { transform: [{ translateY: scanY }] }]} />}
          {pct >= 100 && (
            <FadeIn distance={4} style={styles.scanDone}>
              <SymbolView name={CHECK_ICON} size={15} weight="bold" tintColor="#fff" />
            </FadeIn>
          )}
        </View>
      )}
      <Text style={[styles.pct, selfieUri && styles.pctSmall]}>{pct}%</Text>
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
                {done && (
                  <FadeIn distance={3} duration={260}>
                    <SymbolView name={CHECK_ICON} size={12} weight="bold" tintColor={colors.rose} />
                  </FadeIn>
                )}
              </View>
              <Text style={[styles.buildLabel, (done || active) && styles.buildLabelOn]}>{label}</Text>
            </View>
          );
        })}
      </View>
      <FadeIn key={tip} style={styles.tipCard}>
        <SymbolView name={{ ios: 'lightbulb.fill', android: 'lightbulb', web: 'lightbulb' }} size={16} tintColor={colors.rose} />
        <Text style={styles.tipText}>{tip}</Text>
      </FadeIn>
    </ScrollView>
  );
}

const SCAN_H = 200;

/** One horizontal gutter for the header, body and footer so everything lines up. */
const GUTTER = 24;
const CARD_RADIUS = 20;
const continuous = { borderCurve: 'continuous' } as const;

/** One side of the before/after page; shows a placeholder until a real photo is set in data/beforeAfter. */
function BeforeAfterCard({ label, photo, delay, after }: {
  label: string; photo: ImageSourcePropType | null; delay: number; after?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <FadeIn delay={delay} distance={12} style={styles.baCard}>
      {photo ? (
        <Image source={photo} style={styles.baPhoto} resizeMode="cover" />
      ) : (
        <View style={[styles.baPhoto, styles.baEmpty, after && styles.baEmptyAfter]}>
          <SymbolView
            name={after
              ? { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }
              : { ios: 'face.smiling', android: 'sentiment_satisfied', web: 'sentiment_satisfied' }}
            size={40}
            tintColor={after ? colors.rose : colors.muted}
          />
        </View>
      )}
      <View style={[styles.baTag, after && styles.baTagAfter]}>
        <Text style={[styles.baTagText, after && styles.baTagTextAfter]}>{label}</Text>
      </View>
    </FadeIn>
  );
}

const useStyles = createStyles((colors) => ({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 8 },
  backBtnPlaceholder: { width: 44, height: 44 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.fill, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: colors.rose },
  body: { flexGrow: 1, paddingHorizontal: GUTTER, paddingTop: 24, paddingBottom: 24 },
  stepBody: { flexGrow: 1 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: colors.ink, letterSpacing: -0.6 },
  hint: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 10 },
  options: { marginTop: 28, gap: 10 },
  option: {
    flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.fill,
    borderRadius: CARD_RADIUS, ...continuous, paddingHorizontal: 16, paddingVertical: 16, minHeight: 64,
  },
  optionIcon: {
    width: 40, height: 40, borderRadius: 12, ...continuous, backgroundColor: colors.roseSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  optionIconOn: { backgroundColor: 'rgba(255,255,255,0.16)' },
  optionOn: { backgroundColor: colors.inverse },
  optionLabel: { fontSize: 17, fontWeight: '600', color: colors.ink, letterSpacing: -0.2 },
  optionSub: { fontSize: 14, color: colors.muted, marginTop: 2 },
  textOn: { color: '#fff' },
  subOn: { color: 'rgba(255,255,255,0.7)' },
  imageCard: { backgroundColor: colors.fill, borderRadius: CARD_RADIUS, ...continuous, padding: 8 },
  imageRow: { flexDirection: 'row', gap: 4, borderRadius: 14, ...continuous, overflow: 'hidden' },
  swatch: { flex: 1, aspectRatio: 1.2 },
  imageCardText: { paddingHorizontal: 10, paddingTop: 12, paddingBottom: 6 },
  check: {
    width: 24, height: 24, borderRadius: 8, ...continuous, borderWidth: 2, borderColor: colors.control,
    alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: '#fff', borderColor: '#fff' },
  radio: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.control,
    alignItems: 'center', justifyContent: 'center',
  },
  radioOn: { borderColor: '#fff' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff' },
  input: {
    backgroundColor: colors.fill, borderRadius: CARD_RADIUS, ...continuous, borderWidth: 2, borderColor: 'transparent',
    paddingHorizontal: 18, paddingVertical: 18, fontSize: 18, color: colors.ink, marginTop: 28,
  },
  codeInput: { fontSize: 22, fontWeight: '700', letterSpacing: 3, textAlign: 'center' },
  inputBad: { borderColor: colors.bad },
  usernameBox: { flexDirection: 'row', alignItems: 'center' },
  at: { fontSize: 18, color: colors.muted, marginRight: 2 },
  usernameInput: { flex: 1, fontSize: 18, color: colors.ink, padding: 0 },
  usernameStatus: { fontSize: 14, color: colors.muted, marginTop: 10, marginLeft: 4 },
  error: { color: colors.bad, fontSize: 14, marginTop: 10, marginLeft: 4 },
  footer: { paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: 16 },
  cta: {
    backgroundColor: colors.inverse, borderRadius: 999, height: 56, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.shadow, shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 },
  },
  ctaOff: { backgroundColor: colors.disabled, shadowOpacity: 0 },
  ctaText: { color: '#fff', fontWeight: '700', fontSize: 17, letterSpacing: -0.2 },

  // Encouragement
  note: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 24 },
  heroIcon: {
    width: 104, height: 104, borderRadius: 32, ...continuous, backgroundColor: colors.roseSoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: 28,
  },
  noteBody: { fontSize: 17, lineHeight: 25, maxWidth: 340 },

  // Before / after
  baRow: { flexDirection: 'row', gap: 12, marginBottom: 32, alignSelf: 'stretch' },
  baCard: { flex: 1 },
  baPhoto: { width: '100%', aspectRatio: 3 / 4, borderRadius: 22, ...continuous, backgroundColor: colors.fill, overflow: 'hidden' },
  baEmpty: { alignItems: 'center', justifyContent: 'center' },
  baEmptyAfter: { backgroundColor: colors.roseSoft },
  baTag: {
    position: 'absolute', top: 10, left: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999,
    backgroundColor: colors.card,
  },
  baTagAfter: { backgroundColor: colors.rose },
  baTagText: { fontSize: 13, fontWeight: '700', color: colors.ink },
  baTagTextAfter: { color: '#fff' },

  // Permissions
  permIcon: {
    width: 88, height: 88, borderRadius: 26, ...continuous, backgroundColor: colors.roseSoft, alignItems: 'center',
    justifyContent: 'center', marginBottom: 24,
  },
  permPoints: { marginTop: 24, gap: 14 },
  permPoint: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  permPointText: { flex: 1, fontSize: 16, lineHeight: 22, color: colors.ink },
  permFine: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 28, textAlign: 'center' },

  // Selfie
  selfieFrame: {
    marginTop: 22, alignSelf: 'center', width: '56%', aspectRatio: 3 / 4, borderRadius: 28, ...continuous,
    overflow: 'hidden', backgroundColor: colors.fill,
  },
  selfieFrameEmpty: { backgroundColor: colors.card, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.rose },
  selfieImg: { width: '100%', height: '100%' },
  selfieEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 16 },
  selfieIcon: {
    width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.roseSoft,
  },
  selfieEmptyText: { color: colors.ink, fontWeight: '700', fontSize: 15, textAlign: 'center' },
  selfieBtns: { flexDirection: 'row', gap: 10, marginTop: 20 },
  selfieBtnWrap: { flex: 1 },
  selfieBtn: {
    minHeight: 50, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 999, flexDirection: 'row', gap: 8,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.fill,
  },
  selfieBtnPrimary: { backgroundColor: colors.rose },
  selfieBtnText: { fontSize: 15, fontWeight: '700', color: colors.ink },

  // Consent
  dataList: { marginTop: 24, gap: 16, backgroundColor: colors.fill, borderRadius: CARD_RADIUS, ...continuous, padding: 16 },
  dataRow: { flexDirection: 'row', gap: 12 },
  dataIcon: {
    width: 36, height: 36, borderRadius: 11, ...continuous, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  dataTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  dataBody: { fontSize: 14, lineHeight: 19, color: colors.muted, marginTop: 2 },
  checkRow: { flexDirection: 'row', gap: 12, marginTop: 20, alignItems: 'flex-start', paddingHorizontal: 4 },
  box: {
    width: 24, height: 24, borderRadius: 8, ...continuous, borderWidth: 2, borderColor: colors.control, alignItems: 'center',
    justifyContent: 'center', marginTop: 1,
  },
  boxOn: { backgroundColor: colors.inverse, borderColor: colors.inverse },
  checkLabel: { flex: 1, fontSize: 14, lineHeight: 20, color: colors.ink },
  inlineLink: { color: colors.rose, fontWeight: '700' },

  // Building
  building: { flexGrow: 1, paddingHorizontal: 32, paddingVertical: 32, justifyContent: 'center' },
  scanFrame: {
    width: SCAN_H * 0.78, height: SCAN_H, borderRadius: 28, ...continuous, overflow: 'hidden', alignSelf: 'center',
    marginBottom: 20, borderWidth: 3, borderColor: colors.roseSoft,
  },
  scanImg: { width: '100%', height: '100%' },
  scanLine: {
    position: 'absolute', left: 0, right: 0, top: 0, height: 4, backgroundColor: colors.rose,
    shadowColor: colors.rose, shadowOpacity: 0.9, shadowRadius: 10, shadowOffset: { width: 0, height: 0 },
  },
  scanDone: {
    position: 'absolute', right: 10, bottom: 10, width: 30, height: 30, borderRadius: 15,
    backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center',
  },
  pctSmall: { fontSize: 48 },
  // About you, thanks, rating, plan
  birthday: { marginTop: 24 },
  privacyCard: {
    flexDirection: 'row', gap: 12, alignItems: 'center', marginTop: 32, padding: 16, borderRadius: CARD_RADIUS,
    ...continuous, backgroundColor: colors.roseSoft, alignSelf: 'stretch',
  },
  privacyText: { flex: 1, color: colors.ink, fontSize: 14, lineHeight: 20 },
  stars: { flexDirection: 'row', gap: 6, marginBottom: 24 },
  planBadge: {
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.rose, alignSelf: 'center',
    alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  planChips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 16 },
  planChip: { backgroundColor: colors.roseSoft, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  planChipText: { color: colors.ink, fontSize: 13, fontWeight: '600' },
  planList: { marginTop: 24, gap: 10 },
  planRow: {
    flexDirection: 'row', gap: 14, backgroundColor: colors.card, borderRadius: CARD_RADIUS, ...continuous, padding: 16,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  planNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.inverse, alignItems: 'center', justifyContent: 'center' },
  planNumText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  planRowHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  planStepTitle: { fontSize: 16, fontWeight: '700', color: colors.ink },
  planStepBody: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 3 },
  pct: { fontSize: 72, fontWeight: '600', color: colors.ink, textAlign: 'center', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  buildTitle: { fontSize: 22, fontWeight: '700', color: colors.ink, textAlign: 'center', marginTop: 4 },
  buildTrack: { height: 8, borderRadius: 4, backgroundColor: colors.fill, marginTop: 28, overflow: 'hidden' },
  buildFill: { height: '100%', borderRadius: 4, backgroundColor: colors.rose },
  buildList: { marginTop: 32, gap: 14 },
  buildRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  buildDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  buildDotOn: { backgroundColor: colors.roseSoft },
  buildLabel: { flex: 1, fontSize: 16, color: colors.muted, fontWeight: '500' },
  buildLabelOn: { color: colors.ink, fontWeight: '600' },
  tipCard: {
    marginTop: 32, backgroundColor: colors.roseSoft, borderRadius: CARD_RADIUS, ...continuous, padding: 16,
    flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  tipText: { flex: 1, color: colors.ink, fontSize: 15, lineHeight: 21 },
}));
