import * as AppleAuthentication from 'expo-apple-authentication';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Alert, Animated, Easing, ImageSourcePropType, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View,
  ViewStyle, useWindowDimensions,
} from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../AppDataContext';
import { FadeIn, PressableScale, Pulse } from '../components/Motion';
import { useAuth } from '../AuthContext';
import { useSubscription } from '../SubscriptionContext';
import { Profile } from '../data/products';
import { openLegal } from '../legal';
import { scriptFont, createStyles, useTheme } from '../theme';
import { formatCooldown, useResendCooldown } from '../useResendCooldown';

/**
 * landing → "Get started" → onboarding, which ends with this screen in `signup` mode
 *         → "Sign in"     → signin (Apple / Google / email) → email → code
 */
type Mode = 'landing' | 'signup' | 'email' | 'code';

// AI-generated beauty portraits (Higgsfield), one per skin depth: fair, medium, deep.
const HERO = [
  require('../../assets/landing/girl-1.jpg'),
  require('../../assets/landing/girl-2.jpg'),
  require('../../assets/landing/girl-3.jpg'),
];
type Intent = 'signup' | 'signin';

/** Sample answers for the development "skip onboarding" button. */
const DEV_PROFILE: Profile = {
  email: 'dev@example.com',
  skill: 'some',
  skinType: 'combo',
  undertone: 'neutral',
  concerns: ['pores'],
  coverage: 'medium',
  budget: 2,
  goals: ['looks', 'learn'],
  frequency: 'weekly',
  termsAcceptedAt: '2026-01-01T00:00:00.000Z',
  aiPhotoConsent: true,
};

const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

type Props = {
  /** Shown as the last onboarding step: starts at the account options, Back leaves to onboarding. */
  embedded?: { onBack: () => void };
};


/** Google sign-in is hidden for now (its setup isn't finished); flip to true to bring the button back. */
const GOOGLE_SIGN_IN = false;
export function SignInScreen({ embedded }: Props = {}) {
  const { colors } = useTheme();
  const styles = useStyles();
  const auth = useAuth();
  const { setProfile } = useApp();
  const { setDevPremium } = useSubscription();
  const [mode, setMode] = useState<Mode>(embedded ? 'signup' : 'landing');
  const [intent, setIntent] = useState<Intent>('signup');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<null | 'email' | 'google' | 'apple'>(null);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const resend = useResendCooldown();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const win = useWindowDimensions();
  // Portrait cards sized to fit the screen: at most ~44% of its width or of its height.
  const photoW = Math.min(win.width * 0.44, win.height * 0.44 * 0.75, 250);
  const photoH = (photoW * 4) / 3;
  const shift = photoW * 0.68;

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
  }, []);

  const cleanEmail = email.trim().toLowerCase();

  const go = (m: Mode, i: Intent = intent) => {
    setMode(m);
    setIntent(i);
    setError(null);
    setCode('');
  };

  const back = () => {
    if (mode === 'code') go('email');
    else if (mode === 'email') go('signup');
    else if (embedded) embedded.onBack();
    else go('landing');
  };

  const run = async (kind: 'email' | 'google' | 'apple', fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(null);
    }
  };

  const sendCode = () => {
    if (!isValidEmail(email)) return;
    run('email', async () => {
      await auth.sendCode(cleanEmail, intent === 'signup');
      resend.start();
      go('code');
    });
  };

  const verify = () => {
    if (code.length !== 6) return;
    // On success the session changes and the root layout moves on to onboarding.
    run('email', () => auth.verifyCode(cleanEmail, code));
  };

  if (mode === 'landing') {
    return (
      <View style={styles.root}>
        {/* A soft rose glow behind the photos */}
        <View style={styles.glow} pointerEvents="none" />
        <View
          style={[styles.collage, { height: photoH + 48 }]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {/* Side cards fan out from behind the centre one, then all three float gently. */}
          <HeroCard source={HERO[0]} w={photoW} h={photoH} x={-shift} y={14} rotate={-9} scale={0.86} delay={250} period={3200} />
          <HeroCard source={HERO[2]} w={photoW} h={photoH} x={shift} y={14} rotate={9} scale={0.86} delay={400} period={3600} />
          <HeroCard source={HERO[1]} w={photoW} h={photoH} x={0} y={0} rotate={0} scale={1} delay={0} period={2800} />
        </View>
        <FadeIn delay={500} distance={16} duration={600} style={styles.landingTop}>
          <Text style={styles.landingLogo}>Baddies</Text>
          <Text style={styles.landingTitle}>
            Makeup that{'\n'}actually <Text style={{ color: colors.rose }}>suits you</Text>
          </Text>
          <Text style={styles.landingSub}>Shades matched to your skin and looks tried on your own face.</Text>
          <View style={styles.perks}>
            {PERKS.map((p) => (
              <View key={p.label} style={styles.perk}>
                <SymbolView name={p.icon} size={13} tintColor={colors.rose} />
                <Text style={styles.perkText}>{p.label}</Text>
              </View>
            ))}
          </View>
        </FadeIn>
        <FadeIn delay={700} distance={16} duration={600} style={styles.landingBottom}>
          <PrimaryButton label="Get started" onPress={() => router.push('/onboarding')} style={styles.noMargin} />
          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Already have an account?</Text>
            <Pressable hitSlop={8} onPress={() => go('signup', 'signin')} accessibilityRole="button">
              <Text style={styles.link}>Sign in</Text>
            </Pressable>
          </View>
          {auth.skipForDev && (
            <View style={styles.devBox}>
              <Text style={styles.devLabel}>DEVELOPMENT ONLY</Text>
              <View style={styles.devRow}>
                <Pressable
                  style={styles.devBtn}
                  onPress={() => {
                    setProfile(DEV_PROFILE);
                    setDevPremium?.(false);
                    auth.skipForDev?.();
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.devBtnText}>Skip to app{'\n'}(free)</Text>
                </Pressable>
                <Pressable
                  style={styles.devBtn}
                  onPress={() => {
                    setProfile(DEV_PROFILE);
                    setDevPremium?.(true);
                    auth.skipForDev?.();
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.devBtnText}>Skip to app{'\n'}with Premium</Text>
                </Pressable>
              </View>
            </View>
          )}
        </FadeIn>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <SymbolView name={BACK_ICON} size={16} weight="semibold" tintColor={colors.ink} fallback={<Text style={styles.backText}>‹</Text>} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {/* Keyed on the mode so each screen fades in. The email and code screens open the keyboard as they
            appear, and fading in while it opens blanks the whole page for a moment, so those show in place. */}
        <FadeIn key={mode} style={styles.grow} animate={mode === 'signup'}>
        {mode === 'signup' && (
          <>
            <Text style={styles.title}>{intent === 'signup' ? 'Save your plan' : 'Welcome back'}</Text>
            <Text style={styles.subtitle}>
              {intent === 'signup'
                ? 'Create your account to keep your plan, looks and progress, and pick up on any phone.'
                : 'Sign in to pick up where you left off.'}
            </Text>
            <View style={styles.social}>
              {appleAvailable && (
                <FadeIn delay={80}>
                  {/* Same pill as Google and email; Apple's guidelines allow a custom button with the Apple logo */}
                  <PressableScale
                    scaleTo={0.98}
                    style={styles.socialBtn}
                    onPress={() => run('apple', auth.logInWithApple)}
                    accessibilityRole="button"
                    accessibilityLabel="Continue with Apple"
                  >
                    {busy === 'apple' ? (
                      <ActivityIndicator color={colors.ink} />
                    ) : (
                      <>
                        <View style={styles.socialIcon}>
                          <SymbolView name={{ ios: 'apple.logo', android: 'phone_iphone', web: 'phone_iphone' }} size={20} tintColor={colors.ink} />
                        </View>
                        <Text style={styles.socialText}>Continue with Apple</Text>
                      </>
                    )}
                  </PressableScale>
                </FadeIn>
              )}
              {GOOGLE_SIGN_IN && (
              <FadeIn delay={130}>
              <PressableScale
                scaleTo={0.98}
                style={styles.socialBtn}
                onPress={() => run('google', auth.logInWithGoogle)}
                accessibilityRole="button"
                accessibilityLabel="Continue with Google"
              >
                {busy === 'google' ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <>
                    <View style={styles.socialIcon}>
                      <Text style={styles.gMark}>G</Text>
                    </View>
                    <Text style={styles.socialText}>Continue with Google</Text>
                  </>
                )}
              </PressableScale>
              </FadeIn>
              )}
              <FadeIn delay={180}>
              <PressableScale scaleTo={0.98} style={styles.socialBtn} onPress={() => go('email')} accessibilityRole="button">
                <View style={styles.socialIcon}>
                  <SymbolView name={{ ios: 'envelope.fill', android: 'mail', web: 'mail' }} size={18} tintColor={colors.ink} />
                </View>
                <Text style={styles.socialText}>Continue with email</Text>
              </PressableScale>
              </FadeIn>
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            {!embedded && intent === 'signin' && (
              <View style={styles.switchRow}>
                <Text style={styles.switchText}>New to Baddies?</Text>
                <Pressable hitSlop={8} onPress={() => router.push('/onboarding')}>
                  <Text style={styles.link}>Get started</Text>
                </Pressable>
              </View>
            )}
            <Text style={styles.legal}>
              By continuing you agree to our{' '}
              <Text style={styles.link} onPress={() => openLegal('terms')}>Terms of Use</Text> and{' '}
              <Text style={styles.link} onPress={() => openLegal('privacy')}>Privacy Policy</Text>.
            </Text>
          </>
        )}

        {mode === 'email' && (
          <>
            <Text style={styles.title}>{intent === 'signup' ? 'What’s your email?' : 'Welcome back'}</Text>
            <Text style={styles.subtitle}>
              {intent === 'signup'
                ? 'We’ll send a 6-digit code to confirm it. No password needed.'
                : 'Enter your email and we’ll send you a 6-digit code to sign in.'}
            </Text>
            <TextInput
              ref={inputRef}
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={sendCode}
              placeholder="you@example.com"
              placeholderTextColor={colors.tertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              autoFocus
              style={styles.input}
            />
            {error && <Text style={styles.error}>{error}</Text>}
            <PrimaryButton label="Send code" onPress={sendCode} disabled={!isValidEmail(email)} busy={busy === 'email'} />
          </>
        )}

        {mode === 'code' && (
          <>
            <Pulse min={0.94} style={styles.mailBadge}>
              <SymbolView name={{ ios: 'envelope.open.fill', android: 'drafts', web: 'drafts' }} size={38} tintColor={colors.rose} />
            </Pulse>
            <Text style={[styles.title, styles.center]}>Check your email</Text>
            <Text style={[styles.subtitle, styles.center]}>
              Enter the 6-digit code we sent to{'\n'}
              <Text style={styles.strong}>{cleanEmail}</Text>
            </Text>

            <Pressable style={styles.codeRow} onPress={() => inputRef.current?.focus()}>
              {Array.from({ length: 6 }, (_, i) => (
                <View key={i} style={[styles.codeBox, i === code.length && styles.codeBoxActive]}>
                  <Text style={styles.codeDigit}>{code[i] ?? ''}</Text>
                </View>
              ))}
              <TextInput
                ref={inputRef}
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                onSubmitEditing={verify}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                maxLength={6}
                autoFocus
                caretHidden
                style={styles.hiddenInput}
              />
            </Pressable>

            {error && <Text style={styles.error}>{error}</Text>}

            <PrimaryButton
              label={intent === 'signup' ? 'Create account' : 'Sign in'}
              onPress={verify}
              disabled={code.length !== 6}
              busy={busy === 'email'}
            />

            <View style={styles.verifyLinks}>
              <Pressable
                hitSlop={8}
                disabled={!resend.canResend || !!busy}
                accessibilityRole="button"
                accessibilityState={{ disabled: !resend.canResend }}
                onPress={() =>
                  run('email', async () => {
                    await auth.sendCode(cleanEmail, intent === 'signup');
                    resend.start();
                    Alert.alert('Code sent', `A new code is on its way to ${cleanEmail}.`);
                  })
                }
              >
                <Text style={[styles.link, !resend.canResend && styles.linkWaiting]}>
                  {resend.canResend ? 'Resend code' : `Resend code in ${formatCooldown(resend.seconds)}`}
                </Text>
              </Pressable>
              <Text style={styles.dot}>·</Text>
              <Pressable hitSlop={8} onPress={() => go('email')}>
                <Text style={styles.link}>Change email</Text>
              </Pressable>
            </View>
          </>
        )}
        </FadeIn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** One landing portrait: springs from the centre to its spot, then bobs up and down forever. */
function HeroCard({
  source, w, h, x, y, rotate, scale, delay, period,
}: {
  source: ImageSourcePropType; w: number; h: number; x: number; y: number; rotate: number; scale: number;
  delay: number; period: number;
}) {
  const styles = useStyles();
  const [enter] = useState(() => new Animated.Value(0));
  const [float] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    const entrance = Animated.spring(enter, { toValue: 1, delay, friction: 7, tension: 40, useNativeDriver: true });
    entrance.start();
    // Skip the endless float for people who turned on Reduce Motion.
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce) return;
        const half = { duration: period / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true };
        loop = Animated.loop(
          Animated.sequence([Animated.timing(float, { toValue: 1, ...half }), Animated.timing(float, { toValue: 0, ...half })]),
        );
        loop.start();
      });
    return () => {
      entrance.stop();
      loop?.stop();
    };
  }, [enter, float, delay, period]);

  const transform = [
    { translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
    {
      translateY: Animated.add(
        enter.interpolate({ inputRange: [0, 1], outputRange: [40, y] }),
        float.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }),
      ),
    },
    { rotate: enter.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${rotate}deg`] }) },
    { scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.7, scale] }) },
  ];
  const opacity = enter.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' });

  return (
    <Animated.Image
      source={source}
      resizeMode="cover"
      style={[styles.photo, { width: w, height: h, opacity, transform }]}
    />
  );
}

const BACK_ICON: SymbolViewProps['name'] = { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' };

function PrimaryButton({
  label, onPress, disabled = false, busy = false, style,
}: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean; style?: ViewStyle }) {
  const styles = useStyles();
  return (
    <PressableScale
      style={[styles.button, (disabled || busy) && styles.buttonOff, style]}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{label}</Text>}
    </PressableScale>
  );
}

const GUTTER = 24;

const PERKS: { label: string; icon: SymbolViewProps['name'] }[] = [
  { label: 'Shade match', icon: { ios: 'eyedropper', android: 'colorize', web: 'colorize' } },
  { label: 'Try-on', icon: { ios: 'wand.and.stars', android: 'auto_awesome', web: 'auto_awesome' } },
  { label: 'Skin journal', icon: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' } },
];
const RADIUS = 16;

const useStyles = createStyles((colors) => ({
  root: { flex: 1 },
  grow: { flexGrow: 1 },
  center: { textAlign: 'center' },
  noMargin: { marginTop: 0 },

  // Landing
  collage: { alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  photo: {
    position: 'absolute', borderRadius: 22, borderWidth: 4, borderColor: colors.card,
    backgroundColor: colors.roseSoft, shadowColor: colors.shadow, shadowOpacity: 0.18, shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
  landingTop: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: GUTTER, paddingBottom: 12 },
  // Ends just under the photos, so its edge never crosses the text.
  glow: { position: 'absolute', top: -470, alignSelf: 'center', width: 760, height: 760, borderRadius: 380, backgroundColor: colors.roseSoft, opacity: 0.8 },
  perks: { flexDirection: 'row', gap: 8, marginTop: 18, marginBottom: 10, flexWrap: 'wrap', justifyContent: 'center' },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 11, paddingVertical: 7 },
  perkText: { fontSize: 13, fontWeight: '600', color: colors.ink },
  landingLogo: { fontFamily: scriptFont, fontSize: 36, lineHeight: 56, color: colors.rose, textAlign: 'center' },
  landingTitle: { fontSize: 34, lineHeight: 40, fontWeight: '700', color: colors.ink, letterSpacing: -1, marginTop: 0, textAlign: 'center' },
  landingSub: { fontSize: 16, lineHeight: 23, color: colors.muted, marginTop: 12, textAlign: 'center', maxWidth: 340 },
  landingBottom: { paddingHorizontal: GUTTER, paddingBottom: 16, gap: 4 },
  devBox: {
    borderWidth: 1, borderStyle: 'dashed', borderColor: colors.tertiary, borderRadius: 16, padding: 10, gap: 8, marginTop: 12,
  },
  devLabel: { color: colors.muted, fontSize: 10, fontWeight: '600', letterSpacing: 1, textAlign: 'center' },
  devRow: { flexDirection: 'row', gap: 8 },
  devBtn: { flex: 1, borderRadius: 10, backgroundColor: colors.fill, paddingVertical: 8, alignItems: 'center' },
  devBtnText: { color: colors.ink, fontSize: 12, fontWeight: '600', textAlign: 'center' },

  // Header
  header: { paddingHorizontal: GUTTER, paddingTop: 8, paddingBottom: 8 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.fill, alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 22, color: colors.ink, fontWeight: '600' },

  scroll: { flexGrow: 1, paddingHorizontal: GUTTER, paddingTop: 24, paddingBottom: 24 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: colors.ink, letterSpacing: -0.6 },
  subtitle: { fontSize: 16, color: colors.muted, lineHeight: 23, marginTop: 10, marginBottom: 28 },
  strong: { color: colors.ink, fontWeight: '700' },

  social: { gap: 12 },
  socialBtn: {
    height: 54, borderRadius: RADIUS, borderCurve: 'continuous', backgroundColor: colors.card, borderWidth: 1,
    borderColor: colors.separator,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  // Each icon sits at the same spot on the left, so the three labels line up
  socialIcon: { position: 'absolute', left: 22, width: 24, alignItems: 'center' },
  gMark: { fontSize: 20, fontWeight: '700', color: '#4285F4' },
  socialText: { fontSize: 17, fontWeight: '600', color: colors.ink },

  input: {
    height: 56, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, borderRadius: RADIUS,
    borderCurve: 'continuous', paddingHorizontal: 18, fontSize: 17, color: colors.ink,
  },
  link: { color: colors.rose, fontSize: 15, fontWeight: '700' },
  linkWaiting: { color: colors.muted, fontVariant: ['tabular-nums'] },
  error: {
    color: colors.bad, backgroundColor: colors.badSoft, borderRadius: 12, borderCurve: 'continuous', padding: 12, marginTop: 16,
    fontSize: 14, lineHeight: 20, overflow: 'hidden',
  },

  button: {
    height: 56, backgroundColor: colors.rose, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
    marginTop: 24, shadowColor: colors.rose, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 },
  },
  buttonOff: { opacity: 0.45, shadowOpacity: 0 },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '600' },

  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 24 },
  switchText: { color: colors.muted, fontSize: 15 },
  legal: { color: colors.tertiary, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 'auto', paddingTop: 24 },

  mailBadge: {
    width: 88, height: 88, borderRadius: 26, borderCurve: 'continuous', backgroundColor: colors.roseSoft, alignSelf: 'center',
    alignItems: 'center', justifyContent: 'center', marginTop: 12, marginBottom: 24,
  },
  // Boxes share the row so six always fit, even on the narrowest phones.
  codeRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  codeBox: {
    flex: 1, maxWidth: 52, height: 60, borderRadius: 14, borderCurve: 'continuous', borderWidth: 1.5, borderColor: colors.line,
    backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
  },
  codeBoxActive: { borderColor: colors.rose },
  codeDigit: { fontSize: 26, fontWeight: '600', color: colors.ink },
  hiddenInput: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  verifyLinks: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 20 },
  dot: { color: colors.tertiary },
}));
