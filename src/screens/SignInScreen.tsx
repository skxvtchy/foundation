import * as AppleAuthentication from 'expo-apple-authentication';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { EmailNotConfirmedError, useAuth } from '../AuthContext';
import { colors, scriptFont } from '../theme';

type Mode = 'login' | 'signup' | 'verify';

const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
const MIN_PASSWORD = 8;

export function SignInScreen() {
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<null | 'email' | 'google' | 'apple'>(null);
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
  }, []);

  const cleanEmail = email.trim().toLowerCase();
  const canSubmit =
    mode === 'verify'
      ? code.length === 6
      : isValidEmail(email) && (mode === 'login' ? password.length > 0 : password.length >= MIN_PASSWORD);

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

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
    setCode('');
  };

  const submit = () => {
    if (!canSubmit) return;
    if (mode === 'signup') {
      run('email', async () => {
        const needsCode = await auth.signUp(cleanEmail, password);
        if (needsCode) switchMode('verify');
      });
    } else if (mode === 'login') {
      run('email', async () => {
        try {
          await auth.logIn(cleanEmail, password);
        } catch (e) {
          if (!(e instanceof EmailNotConfirmedError)) throw e;
          await auth.resendSignUpCode(cleanEmail);
          switchMode('verify');
        }
      });
    } else {
      run('email', () => auth.verifySignUp(cleanEmail, code));
    }
  };

  const forgotPassword = () => {
    if (!isValidEmail(email)) {
      setError('Enter your email above, then tap “Forgot password?” again.');
      return;
    }
    run('email', async () => {
      await auth.sendPasswordReset(cleanEmail);
      Alert.alert('Check your email', `We sent a password reset link to ${cleanEmail}.`);
    });
  };

  if (mode === 'verify') {
    return (
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.mailBadge}>
            <Text style={styles.mailEmoji}>💌</Text>
          </View>
          <Text style={[styles.title, styles.center]}>Verify your email</Text>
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
              onSubmitEditing={submit}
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

          <PrimaryButton label="Verify & continue" onPress={submit} disabled={!canSubmit} busy={busy === 'email'} />

          <View style={styles.verifyLinks}>
            <Pressable
              hitSlop={8}
              onPress={() =>
                run('email', async () => {
                  await auth.resendSignUpCode(cleanEmail);
                  Alert.alert('Code sent', `A new code is on its way to ${cleanEmail}.`);
                })
              }
            >
              <Text style={styles.link}>Resend code</Text>
            </Pressable>
            <Text style={styles.dot}>·</Text>
            <Pressable hitSlop={8} onPress={() => switchMode('signup')}>
              <Text style={styles.link}>Change email</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  const isSignup = mode === 'signup';

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.logo}>Baddies</Text>
        <Text style={styles.title}>{isSignup ? 'Create your account' : 'Welcome back'}</Text>
        <Text style={styles.subtitle}>
          {isSignup ? 'Find your shades, try on looks, and track your glow-up.' : 'Log in to pick up where you left off.'}
        </Text>

        {/* Social */}
        <View style={styles.social}>
          {appleAvailable && (
            <View>
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={
                  isSignup
                    ? AppleAuthentication.AppleAuthenticationButtonType.SIGN_UP
                    : AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN
                }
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
            style={({ pressed }) => [styles.googleBtn, pressed && styles.pressed]}
            onPress={() => run('google', auth.logInWithGoogle)}
            accessibilityRole="button"
            accessibilityLabel={isSignup ? 'Sign up with Google' : 'Sign in with Google'}
          >
            {busy === 'google' ? (
              <ActivityIndicator color={colors.ink} />
            ) : (
              <>
                <GoogleMark />
                <Text style={styles.googleText}>{isSignup ? 'Sign up with Google' : 'Sign in with Google'}</Text>
              </>
            )}
          </Pressable>
        </View>

        <View style={styles.divider}>
          <View style={styles.rule} />
          <Text style={styles.dividerText}>or use email</Text>
          <View style={styles.rule} />
        </View>

        {/* Email + password */}
        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          onSubmitEditing={() => inputRef.current?.focus()}
          placeholder="you@example.com"
          placeholderTextColor={colors.tertiary}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType={isSignup ? 'username' : 'emailAddress'}
          returnKeyType="next"
          style={styles.input}
        />

        <View style={styles.labelRow}>
          <Text style={styles.label}>Password</Text>
          {!isSignup && (
            <Pressable hitSlop={8} onPress={forgotPassword}>
              <Text style={styles.smallLink}>Forgot password?</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.passwordWrap}>
          <TextInput
            ref={inputRef}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
            placeholder={isSignup ? `At least ${MIN_PASSWORD} characters` : 'Your password'}
            placeholderTextColor={colors.tertiary}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={isSignup ? 'new-password' : 'current-password'}
            textContentType={isSignup ? 'newPassword' : 'password'}
            returnKeyType="go"
            style={[styles.input, styles.passwordInput]}
          />
          <Pressable hitSlop={10} onPress={() => setShowPassword((s) => !s)} style={styles.eye}>
            <Text style={styles.smallLink}>{showPassword ? 'Hide' : 'Show'}</Text>
          </Pressable>
        </View>
        {isSignup && password.length > 0 && password.length < MIN_PASSWORD && (
          <Text style={styles.hint}>{MIN_PASSWORD - password.length} more characters</Text>
        )}

        {error && <Text style={styles.error}>{error}</Text>}

        <PrimaryButton
          label={isSignup ? 'Create account' : 'Log in'}
          onPress={submit}
          disabled={!canSubmit}
          busy={busy === 'email'}
        />

        <View style={styles.switchRow}>
          <Text style={styles.switchText}>{isSignup ? 'Already have an account?' : 'New to Baddies?'}</Text>
          <Pressable hitSlop={8} onPress={() => switchMode(isSignup ? 'login' : 'signup')}>
            <Text style={styles.link}>{isSignup ? 'Log in' : 'Create account'}</Text>
          </Pressable>
        </View>

        {isSignup && (
          <Text style={styles.legal}>
            By continuing you agree to our Terms of Service and Privacy Policy.
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function PrimaryButton({
  label, onPress, disabled, busy,
}: { label: string; onPress: () => void; disabled: boolean; busy: boolean }) {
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

/** Google "G" drawn with text, so there is no image asset to ship. */
function GoogleMark() {
  return (
    <Text style={styles.gMark}>
      <Text style={{ color: '#4285F4' }}>G</Text>
    </Text>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 28, paddingBottom: 32 },
  center: { textAlign: 'center' },
  logo: { fontFamily: scriptFont, fontSize: 38, color: colors.rose, marginBottom: 18 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, color: colors.muted, lineHeight: 22, marginTop: 6, marginBottom: 26 },
  strong: { color: colors.ink, fontWeight: '700' },

  social: { gap: 12 },
  appleBtn: { width: '100%', height: 52 },
  socialBusy: {
    ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  googleBtn: {
    height: 52, borderRadius: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.separator,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  gMark: { fontSize: 20, fontWeight: '800' },
  googleText: { fontSize: 17, fontWeight: '600', color: colors.ink },

  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 24 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.separator },
  dividerText: { color: colors.muted, fontSize: 13, fontWeight: '600' },

  label: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 8 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 16 },
  input: {
    height: 52, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 14,
    paddingHorizontal: 16, fontSize: 17, color: colors.ink,
  },
  passwordWrap: { justifyContent: 'center' },
  passwordInput: { paddingRight: 64 },
  eye: { position: 'absolute', right: 16 },
  hint: { color: colors.muted, fontSize: 13, marginTop: 6 },
  smallLink: { color: colors.rose, fontSize: 14, fontWeight: '700' },
  link: { color: colors.rose, fontSize: 15, fontWeight: '700' },
  error: {
    color: colors.bad, backgroundColor: colors.badSoft, borderRadius: 12, padding: 12, marginTop: 16,
    fontSize: 14, lineHeight: 20, overflow: 'hidden',
  },

  button: {
    height: 54, backgroundColor: colors.rose, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
    marginTop: 22, shadowColor: colors.rose, shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 },
  },
  buttonOff: { opacity: 0.45, shadowOpacity: 0 },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '800' },
  pressed: { opacity: 0.8, transform: [{ scale: 0.99 }] },

  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 22 },
  switchText: { color: colors.muted, fontSize: 15 },
  legal: { color: colors.tertiary, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 'auto', paddingTop: 24 },

  mailBadge: {
    width: 84, height: 84, borderRadius: 42, backgroundColor: colors.roseSoft, alignSelf: 'center',
    alignItems: 'center', justifyContent: 'center', marginTop: 24, marginBottom: 20,
  },
  mailEmoji: { fontSize: 40 },
  codeRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 4 },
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
