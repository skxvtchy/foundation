import * as AppleAuthentication from 'expo-apple-authentication';
import { SymbolView } from 'expo-symbols';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Alert, Animated, Easing, ImageSourcePropType, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  useWindowDimensions,
} from 'react-native';
import { useApp } from '../AppDataContext';
import { useAuth } from '../AuthContext';
import { Profile } from '../data/products';
import { colors, scriptFont } from '../theme';

/**
 * landing → "Create an account" → signup (Apple / Google / email) → email → code
 *         → "Sign in"           → email → code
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

export function SignInScreen() {
  const auth = useAuth();
  const { setProfile } = useApp();
  const [mode, setMode] = useState<Mode>('landing');
  const [intent, setIntent] = useState<Intent>('signup');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<null | 'email' | 'google' | 'apple'>(null);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);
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
    else if (mode === 'email' && intent === 'signup') go('signup');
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
        <FadeIn delay={500} style={styles.landingTop}>
          <Text style={styles.landingLogo}>Baddies</Text>
          <Text style={styles.landingTitle}>Makeup that{'\n'}actually suits you</Text>
          <Text style={styles.landingSub}>
            Shades matched to your skin, looks tried on your own face, and step-by-step guides.
          </Text>
        </FadeIn>
        <View style={styles.landingBottom}>
          <PrimaryButton label="Create an account" onPress={() => go('signup', 'signup')} />
          <Pressable
            style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
            onPress={() => go('email', 'signin')}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>Sign in</Text>
          </Pressable>
          {auth.skipForDev && (
            <View style={styles.devBox}>
              <Text style={styles.devLabel}>DEVELOPMENT ONLY</Text>
              <View style={styles.devRow}>
                <Pressable style={styles.devBtn} onPress={auth.skipForDev} accessibilityRole="button">
                  <Text style={styles.devBtnText}>Skip sign-up →{'\n'}onboarding</Text>
                </Pressable>
                <Pressable
                  style={styles.devBtn}
                  onPress={() => {
                    setProfile(DEV_PROFILE);
                    auth.skipForDev?.();
                  }}
                  accessibilityRole="button"
                >
                  <Text style={styles.devBtnText}>Skip sign-up &{'\n'}onboarding → app</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <Pressable style={styles.backBtn} onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back">
          <SymbolView name="chevron.left" size={16} weight="semibold" tintColor={colors.ink} fallback={<Text style={styles.backText}>‹</Text>} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {mode === 'signup' && (
          <>
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>Save your kit, looks and progress, and pick up on any phone.</Text>
            <View style={styles.social}>
              {appleAvailable && (
                <View>
                  <AppleAuthentication.AppleAuthenticationButton
                    buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP}
                    buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                    cornerRadius={14}
                    style={styles.appleBtn}
                    onPress={() => run('apple', auth.logInWithApple)}
                  />
                  {busy === 'apple' && (
                    <View style={styles.socialBusy}>
                      <ActivityIndicator color="#fff" />
                    </View>
                  )}
                </View>
              )}
              <Pressable
                style={({ pressed }) => [styles.socialBtn, pressed && styles.pressed]}
                onPress={() => run('google', auth.logInWithGoogle)}
                accessibilityRole="button"
                accessibilityLabel="Sign up with Google"
              >
                {busy === 'google' ? (
                  <ActivityIndicator color={colors.ink} />
                ) : (
                  <>
                    <Text style={styles.gMark}>G</Text>
                    <Text style={styles.socialText}>Sign up with Google</Text>
                  </>
                )}
              </Pressable>
              <Pressable
                style={({ pressed }) => [styles.socialBtn, pressed && styles.pressed]}
                onPress={() => go('email', 'signup')}
                accessibilityRole="button"
              >
                <SymbolView name="envelope.fill" size={18} tintColor={colors.ink} fallback={<Text>✉️</Text>} />
                <Text style={styles.socialText}>Sign up with email</Text>
              </Pressable>
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <View style={styles.switchRow}>
              <Text style={styles.switchText}>Already have an account?</Text>
              <Pressable hitSlop={8} onPress={() => go('email', 'signin')}>
                <Text style={styles.link}>Sign in</Text>
              </Pressable>
            </View>
            <Text style={styles.legal}>By continuing you agree to our Terms of Use and Privacy Policy.</Text>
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
            {intent === 'signin' && (
              <View style={styles.switchRow}>
                <Text style={styles.switchText}>New to Baddies?</Text>
                <Pressable hitSlop={8} onPress={() => go('signup', 'signup')}>
                  <Text style={styles.link}>Create an account</Text>
                </Pressable>
              </View>
            )}
          </>
        )}

        {mode === 'code' && (
          <>
            <View style={styles.mailBadge}>
              <Text style={styles.mailEmoji}>💌</Text>
            </View>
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
                onPress={() =>
                  run('email', async () => {
                    await auth.sendCode(cleanEmail, intent === 'signup');
                    Alert.alert('Code sent', `A new code is on its way to ${cleanEmail}.`);
                  })
                }
              >
                <Text style={styles.link}>Resend code</Text>
              </Pressable>
              <Text style={styles.dot}>·</Text>
              <Pressable hitSlop={8} onPress={() => go('email')}>
                <Text style={styles.link}>Change email</Text>
              </Pressable>
            </View>
          </>
        )}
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

/** Fades and slides its children up once, after `delay` ms. */
function FadeIn({ delay, style, children }: { delay: number; style: object; children: React.ReactNode }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: 600, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay]);
  return (
    <Animated.View
      style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }]}
    >
      {children}
    </Animated.View>
  );
}

function PrimaryButton({
  label, onPress, disabled = false, busy = false,
}: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  return (
    <Pressable
      style={({ pressed }) => [styles.button, (disabled || busy) && styles.buttonOff, pressed && styles.pressed]}
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{label}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { textAlign: 'center' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },

  // Landing
  collage: { alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  photo: {
    position: 'absolute', borderRadius: 22, borderWidth: 4, borderColor: '#fff',
    backgroundColor: colors.roseSoft, shadowColor: '#2B1E24', shadowOpacity: 0.18, shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
  landingTop: { flex: 1, justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 12 },
  landingLogo: { fontFamily: scriptFont, fontSize: 40, lineHeight: 64, color: colors.rose },
  landingTitle: { fontSize: 34, lineHeight: 40, fontWeight: '800', color: colors.ink, letterSpacing: -1, marginTop: 2 },
  landingSub: { fontSize: 17, lineHeight: 24, color: colors.muted, marginTop: 12 },
  landingBottom: { paddingHorizontal: 24, paddingBottom: 20, gap: 12 },
  secondaryBtn: {
    height: 56, borderRadius: 999, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5,
    borderColor: colors.separator, backgroundColor: colors.card,
  },
  secondaryText: { fontSize: 17, fontWeight: '700', color: colors.ink },
  devBox: {
    borderWidth: 1, borderStyle: 'dashed', borderColor: colors.tertiary, borderRadius: 14, padding: 10, gap: 8,
  },
  devLabel: { color: colors.muted, fontSize: 10, fontWeight: '800', letterSpacing: 1, textAlign: 'center' },
  devRow: { flexDirection: 'row', gap: 8 },
  devBtn: { flex: 1, borderRadius: 10, backgroundColor: '#F3EDEF', paddingVertical: 8, alignItems: 'center' },
  devBtnText: { color: colors.ink, fontSize: 12, fontWeight: '600', textAlign: 'center' },

  // Header
  header: { paddingHorizontal: 20, paddingTop: 8 },
  backBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F3EDEF', alignItems: 'center', justifyContent: 'center' },
  backText: { fontSize: 22, color: colors.ink, fontWeight: '600' },

  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 32 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, color: colors.muted, lineHeight: 22, marginTop: 8, marginBottom: 24 },
  strong: { color: colors.ink, fontWeight: '700' },

  social: { gap: 12 },
  appleBtn: { width: '100%', height: 54 },
  socialBusy: {
    ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  socialBtn: {
    height: 54, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  gMark: { fontSize: 20, fontWeight: '800', color: '#4285F4' },
  socialText: { fontSize: 17, fontWeight: '600', color: colors.ink },

  input: {
    height: 54, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 14,
    paddingHorizontal: 16, fontSize: 17, color: colors.ink,
  },
  link: { color: colors.rose, fontSize: 15, fontWeight: '700' },
  error: {
    color: colors.bad, backgroundColor: colors.badSoft, borderRadius: 12, padding: 12, marginTop: 16,
    fontSize: 14, lineHeight: 20, overflow: 'hidden',
  },

  button: {
    height: 56, backgroundColor: colors.rose, borderRadius: 999, alignItems: 'center', justifyContent: 'center',
    marginTop: 22, shadowColor: colors.rose, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 },
  },
  buttonOff: { opacity: 0.45, shadowOpacity: 0 },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '800' },

  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 24 },
  switchText: { color: colors.muted, fontSize: 15 },
  legal: { color: colors.tertiary, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 'auto', paddingTop: 24 },

  mailBadge: {
    width: 84, height: 84, borderRadius: 42, backgroundColor: colors.roseSoft, alignSelf: 'center',
    alignItems: 'center', justifyContent: 'center', marginTop: 12, marginBottom: 20,
  },
  mailEmoji: { fontSize: 40 },
  codeRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  codeBox: {
    width: 48, height: 58, borderRadius: 14, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card,
    alignItems: 'center', justifyContent: 'center',
  },
  codeBoxActive: { borderColor: colors.rose },
  codeDigit: { fontSize: 26, fontWeight: '800', color: colors.ink },
  hiddenInput: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  verifyLinks: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 20 },
  dot: { color: colors.tertiary },
});
