import { Link } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useAuth } from '../AuthContext';
import { FadeIn, PressableScale, Pulse } from '../components/Motion';
import { Skeleton } from '../components/Skeleton';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { createStyles, scriptFont, useTheme } from '../theme';
import { formatCooldown, useResendCooldown } from '../useResendCooldown';

type Intent = 'join' | 'signin';
type Status = { joinedAt: string | null; position: number | null; total: number; onboarded: boolean };
type Row = { joined_at: string | null; position: number | null; total: number; onboarded: boolean };

const isValidEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());
const toStatus = (r: Row): Status => ({
  joinedAt: r.joined_at, position: r.position == null ? null : Number(r.position), total: Number(r.total), onboarded: r.onboarded,
});

/**
 * The website's home page: join the Baddies waitlist (an account is all it takes) or sign in to
 * see your place in line. Accounts that already finished onboarding in the app are told so.
 */
export function WaitlistScreen() {
  const auth = useAuth();
  return auth.session ? <SignedIn /> : <SignedOut />;
}

function SignedOut() {
  const styles = useStyles();
  const { colors } = useTheme();
  const auth = useAuth();
  const [intent, setIntent] = useState<Intent>('join');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const resend = useResendCooldown();
  const clean = email.trim().toLowerCase();

  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };
  const sendCode = () => {
    if (!isValidEmail(email)) return;
    run(async () => {
      await auth.sendCode(clean, intent === 'join');
      resend.start();
      setCode('');
      setStep('code');
    });
  };
  // On success the session changes and <SignedIn> takes over.
  const verify = () => code.length === 6 && run(() => auth.verifyCode(clean, code));
  const switchTo = (i: Intent) => {
    setIntent(i);
    setStep('email');
    setError(null);
    setNotice(null);
  };

  return (
    <Page>
      <FadeIn>
        <View style={styles.kickerRow}>
          <SymbolView name={{ ios: 'iphone', android: 'smartphone', web: 'smartphone' }} size={14} tintColor={colors.rose} />
          <Text style={styles.kicker}>Coming soon to iPhone</Text>
        </View>
        <Text style={styles.title} accessibilityRole="header">Makeup that actually suits you</Text>
        <Text style={styles.sub}>
          Shades matched to your skin, looks tried on your own face, and step-by-step guides. Make an account to join the waitlist.
        </Text>
      </FadeIn>

      <FadeIn delay={120} style={styles.card}>
        <View style={styles.tabs} accessibilityRole="tablist">
          {(['join', 'signin'] as const).map((i) => (
            <Pressable
              key={i}
              onPress={() => switchTo(i)}
              style={[styles.tab, intent === i && styles.tabOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: intent === i }}
            >
              <Text style={[styles.tabText, intent === i && styles.tabTextOn]}>{i === 'join' ? 'Join the waitlist' : 'Sign in'}</Text>
            </Pressable>
          ))}
        </View>

        {/* Keyed so switching tabs or moving to the code step fades the form in. */}
        <FadeIn key={`${intent}-${step}`} distance={8}>
        {step === 'email' ? (
          <>
            <Text style={styles.label} nativeID="email-label">Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={sendCode}
              placeholder="you@example.com"
              placeholderTextColor={colors.tertiary}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              accessibilityLabelledBy="email-label"
              style={styles.input}
            />
            <Button
              label={intent === 'join' ? 'Create account' : 'Send sign-in code'}
              onPress={sendCode}
              disabled={!isValidEmail(email) || !isSupabaseConfigured}
              busy={busy}
            />
            <Text style={styles.hint}>
              {intent === 'join'
                ? 'We’ll email you a 6-digit code to confirm it. No password needed.'
                : 'Enter the email you signed up with and we’ll send you a code.'}
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.label} nativeID="code-label">
              Enter the 6-digit code sent to <Text style={styles.strong}>{clean}</Text>
            </Text>
            <TextInput
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
              onSubmitEditing={verify}
              placeholder="123456"
              placeholderTextColor={colors.tertiary}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              autoFocus
              accessibilityLabelledBy="code-label"
              style={[styles.input, styles.codeInput]}
            />
            <Button label={intent === 'join' ? 'Join the waitlist' : 'Sign in'} onPress={verify} disabled={code.length !== 6} busy={busy} />
            <View style={styles.row}>
              <Pressable
                hitSlop={8}
                disabled={!resend.canResend || busy}
                accessibilityRole="button"
                accessibilityState={{ disabled: !resend.canResend }}
                onPress={() => run(async () => {
                  await auth.sendCode(clean, intent === 'join');
                  resend.start();
                  setNotice(`A new code is on its way to ${clean}.`);
                })}
              >
                <Text style={[styles.link, !resend.canResend && styles.linkWaiting]}>
                  {resend.canResend ? 'Resend code' : `Resend code in ${formatCooldown(resend.seconds)}`}
                </Text>
              </Pressable>
              <Text style={styles.dot}>·</Text>
              <Pressable hitSlop={8} onPress={() => setStep('email')}>
                <Text style={styles.link}>Change email</Text>
              </Pressable>
            </View>
          </>
        )}
        </FadeIn>
        {notice && <Text style={styles.notice}>{notice}</Text>}
        {error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
        {!isSupabaseConfigured && <Text style={styles.error}>Accounts aren’t set up yet: add the Supabase keys to .env.local.</Text>}
        <Text style={styles.legal}>
          By continuing you agree to our <Link href="/terms" style={styles.inlineLink}>Terms of Use</Link> and{' '}
          <Link href="/privacy" style={styles.inlineLink}>Privacy Policy</Link>.
        </Text>
      </FadeIn>
    </Page>
  );
}

function SignedIn() {
  const styles = useStyles();
  const { colors } = useTheme();
  const auth = useAuth();
  const email = auth.session?.user.email ?? '';
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    loadStatus().then(
      (s) => live && setStatus(s),
      (e: Error) => live && setError(`Couldn’t load your spot: ${e.message}`),
    );
    return () => {
      live = false;
    };
  }, [attempt]);

  return (
    <Page>
      <FadeIn style={styles.card}>
        {error ? (
          <>
            <Text style={styles.error} accessibilityRole="alert">{error}</Text>
            <Button
              label="Try again"
              onPress={() => {
                setError(null);
                setAttempt((n) => n + 1);
              }}
            />
          </>
        ) : !status ? (
          <View style={{ alignItems: 'center', gap: 12 }} accessibilityLabel="Loading" accessible>
            <Skeleton width={64} height={64} radius={32} />
            <Skeleton width="60%" height={24} radius={8} />
            <Skeleton width="88%" height={14} />
            <Skeleton width="70%" height={14} />
          </View>
        ) : status.onboarded ? (
          <>
            <Pulse min={0.94} style={styles.heroIcon}>
              <SymbolView name={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }} size={30} tintColor={colors.rose} />
            </Pulse>
            <Text style={styles.cardTitle}>You’re already a Baddie</Text>
            <Text style={styles.sub}>
              <Text style={styles.strong}>{email}</Text> has finished setting up in the app. Open Baddies on your iPhone and sign in with this email to pick up where you left off.
            </Text>
          </>
        ) : (
          <>
            <View style={styles.kickerRow}>
              <SymbolView
                name={{ ios: 'checkmark.seal.fill', android: 'verified', web: 'verified' }}
                size={14}
                tintColor={colors.rose}
              />
              <Text style={styles.kicker}>You’re on the list</Text>
            </View>
            <Text style={styles.position}>#{status.position?.toLocaleString() ?? '—'}</Text>
            <Text style={styles.sub}>
              {status.total > 1 ? `of ${status.total.toLocaleString()} on the waitlist. ` : ''}
              We’ll email <Text style={styles.strong}>{email}</Text> when Baddies is ready for you.
            </Text>
            {status.joinedAt && (
              <Text style={styles.hint}>Joined {new Date(status.joinedAt).toLocaleDateString(undefined, { dateStyle: 'long' })}</Text>
            )}
          </>
        )}
        <Pressable hitSlop={8} onPress={() => auth.signOut().catch(() => {})} style={styles.signOut} accessibilityRole="button">
          <Text style={styles.link}>Sign out</Text>
        </Pressable>
      </FadeIn>
    </Page>
  );
}

/** Your waitlist status; joins the list if this account isn't on it and hasn't onboarded in the app. */
async function loadStatus(): Promise<Status> {
  const { data, error } = await supabase.rpc('my_waitlist_status').single<Row>();
  if (error) throw error;
  const s = toStatus(data);
  if (s.onboarded || s.joinedAt) return s;
  const joined = await supabase.rpc('join_waitlist', { p_source: 'web' }).single<Row>();
  if (joined.error) throw joined.error;
  return toStatus(joined.data);
}

function Page({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <View style={styles.column}>
        <Text style={styles.logo}>Baddies</Text>
        {children}
        <View style={styles.footer}>
          <Link href="/terms" style={styles.footerLink}>Terms of Use</Link>
          <Text style={styles.dot}>·</Text>
          <Link href="/privacy" style={styles.footerLink}>Privacy Policy</Link>
        </View>
      </View>
    </ScrollView>
  );
}

function Button({ label, onPress, disabled = false, busy = false }: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean }) {
  const styles = useStyles();
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={[styles.button, (disabled || busy) && styles.buttonOff]}
    >
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{label}</Text>}
    </PressableScale>
  );
}

const continuous = { borderCurve: 'continuous' } as const;

const useStyles = createStyles((colors) => ({
  scroll: { flexGrow: 1, paddingHorizontal: 24, paddingVertical: 40 },
  column: { width: '100%', maxWidth: 480, alignSelf: 'center', flexGrow: 1 },
  logo: { fontFamily: scriptFont, fontSize: 40, lineHeight: 64, color: colors.rose, marginBottom: 24 },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kicker: { fontSize: 13, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: colors.rose },
  title: { fontSize: 38, lineHeight: 44, fontWeight: '600', letterSpacing: -1, color: colors.ink, marginTop: 10 },
  sub: { fontSize: 16, lineHeight: 24, color: colors.muted, marginTop: 12 },
  strong: { fontWeight: '700', color: colors.ink },
  card: {
    marginTop: 32, padding: 24, borderRadius: 24, ...continuous, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.line,
    shadowColor: colors.shadow, shadowOpacity: 0.06, shadowRadius: 24, shadowOffset: { width: 0, height: 8 },
  },
  cardTitle: { fontSize: 24, fontWeight: '600', color: colors.ink, letterSpacing: -0.5 },
  heroIcon: {
    width: 64, height: 64, borderRadius: 20, ...continuous, backgroundColor: colors.roseSoft,
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
  },
  position: { fontSize: 56, fontWeight: '600', color: colors.ink, letterSpacing: -2, marginTop: 4, fontVariant: ['tabular-nums'] },
  tabs: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 14, ...continuous, padding: 4, marginBottom: 20 },
  tab: { flex: 1, paddingVertical: 10, borderRadius: 10, ...continuous, alignItems: 'center' },
  tabOn: { backgroundColor: colors.card, shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  tabText: { fontSize: 15, fontWeight: '600', color: colors.muted },
  tabTextOn: { color: colors.ink },
  label: { fontSize: 14, color: colors.muted, marginBottom: 8 },
  input: {
    height: 52, borderRadius: 14, ...continuous, paddingHorizontal: 16, fontSize: 17, color: colors.ink,
    backgroundColor: colors.fill, marginBottom: 14,
  },
  codeInput: { letterSpacing: 8, fontSize: 22, fontWeight: '700' },
  button: { height: 52, borderRadius: 26, backgroundColor: colors.rose, alignItems: 'center', justifyContent: 'center' },
  buttonOff: { backgroundColor: colors.disabled },
  buttonText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  hint: { fontSize: 13, color: colors.muted, marginTop: 12, lineHeight: 18 },
  row: { flexDirection: 'row', gap: 8, marginTop: 16, justifyContent: 'center' },
  link: { fontSize: 14, color: colors.rose, fontWeight: '600' },
  linkWaiting: { color: colors.muted, fontVariant: ['tabular-nums'] },
  dot: { color: colors.tertiary },
  notice: { fontSize: 14, color: colors.good, marginTop: 12 },
  error: { fontSize: 14, color: colors.bad, marginTop: 12, lineHeight: 20 },
  legal: { fontSize: 12, color: colors.muted, marginTop: 20, lineHeight: 18 },
  inlineLink: { color: colors.rose, fontWeight: '600' },
  signOut: { marginTop: 20, alignSelf: 'flex-start' },
  footer: { flexDirection: 'row', gap: 8, marginTop: 'auto', paddingTop: 40, alignItems: 'center', justifyContent: 'center' },
  footerLink: { fontSize: 14, color: colors.muted },
}));
