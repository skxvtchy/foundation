import { useState } from 'react';
import {
  ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { colors } from '../theme';

type Props = {
  onSendCode: (email: string) => Promise<void>;
  onVerify: (email: string, code: string) => Promise<void>;
};

const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export function SignInScreen({ onSendCode, onVerify }: Props) {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cleanEmail = email.trim().toLowerCase();
  const canSubmit = step === 'email' ? isValidEmail(email) : code.length === 6;

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (!canSubmit || busy) return;
    if (step === 'email') {
      run(async () => {
        await onSendCode(cleanEmail);
        setStep('code');
      });
    } else {
      run(() => onVerify(cleanEmail, code));
    }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.body}>
        <Text style={styles.logo}>Baddies</Text>
        {step === 'email' ? (
          <>
            <Text style={styles.title}>Sign in</Text>
            <Text style={styles.hint}>We’ll email you a 6-digit code. No password needed.</Text>
            <TextInput
              key="email"
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={submit}
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              autoFocus
              style={styles.input}
            />
          </>
        ) : (
          <>
            <Text style={styles.title}>Check your email</Text>
            <Text style={styles.hint}>
              Enter the code we sent to <Text style={styles.strong}>{cleanEmail}</Text>.
            </Text>
            <TextInput
              key="code"
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
              onSubmitEditing={submit}
              placeholder="123456"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              autoFocus
              style={[styles.input, styles.codeInput]}
            />
            <View style={styles.row}>
              <Pressable onPress={() => run(() => onSendCode(cleanEmail))} hitSlop={8} disabled={busy}>
                <Text style={styles.link}>Resend code</Text>
              </Pressable>
              <Pressable onPress={() => { setStep('email'); setCode(''); setError(null); }} hitSlop={8}>
                <Text style={styles.link}>Use a different email</Text>
              </Pressable>
            </View>
          </>
        )}
        {error && <Text style={styles.error}>{error}</Text>}
      </View>

      <Pressable
        style={[styles.button, (!canSubmit || busy) && styles.buttonOff]}
        onPress={submit}
        disabled={!canSubmit || busy}
        accessibilityRole="button"
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>{step === 'email' ? 'Send code' : 'Sign in'}</Text>
        )}
      </Pressable>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 24 },
  body: { flex: 1, paddingTop: 40 },
  logo: { fontFamily: 'Pacifico_400Regular', fontSize: 40, color: colors.rose, marginBottom: 16 },
  title: { fontSize: 30, fontWeight: '800', color: colors.ink, marginBottom: 8 },
  hint: { fontSize: 15, color: colors.muted, lineHeight: 21, marginBottom: 20 },
  strong: { color: colors.ink, fontWeight: '700' },
  input: {
    borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, borderRadius: 14,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 17, color: colors.ink,
  },
  codeInput: { fontSize: 26, letterSpacing: 8, textAlign: 'center', fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 },
  link: { color: colors.rose, fontSize: 14, fontWeight: '700' },
  error: { color: colors.bad, marginTop: 12, fontSize: 14 },
  button: { backgroundColor: colors.rose, borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  buttonOff: { opacity: 0.45 },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '800' },
});
