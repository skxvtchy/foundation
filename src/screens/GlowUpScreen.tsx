import { File } from 'expo-file-system';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Image, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { GeneratingOverlay } from '../components/GeneratingOverlay';
import { FadeIn, PressableScale } from '../components/Motion';
import { GLOW_UP_ID, saveGlam } from '../glamHistory';
import { guessMime } from '../mime';
import { downloadPhoto } from '../photos';
import { INVITES_FOR_SCAN, inviteScanStatus, myReferralCount, referralCodeFor, registerMyCode } from '../referral';
import { createStyles } from '../theme';
import { glowUp, GlowUpUsedError } from '../tryOn';

const MESSAGES = ['Reading your skin…', 'Calming redness…', 'Clearing blemishes…', 'Brightening under your eyes…', 'Bringing out your glow…'];

type Props = {
  selfieUri: string;
  /** For their invite code. */
  email: string;
  /** Without Premium it takes 3 friends signing up with their code. */
  premium: boolean;
  /** They've agreed to send photos to the AI provider. Otherwise the button asks first. */
  allowed: boolean;
  onAllow: () => void;
  onPremium: () => void;
  onDone: () => void;
};

/** Their selfie on its best skin day: a processing screen, then a before/after to drag across. */
export function GlowUpScreen({ selfieUri, email, premium, allowed, onAllow, onPremium, onDone }: Props) {
  const styles = useStyles();
  const [after, setAfter] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const { joined, freeScan } = useInvites(email, premium);
  const unlocked = premium || freeScan;
  const started = useRef(false);
  const live = useRef(true);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  });
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const make = useCallback(async () => {
    try {
      const imageBase64 = await new File(selfieUri).base64();
      const url = await glowUp({ imageBase64, mimeType: guessMime(selfieUri) });
      // Shown from the phone, so the before/after never waits on a half-loaded picture.
      const uri = await downloadPhoto(url).catch(() => url.split('#')[0]);
      // Kept in Glam under Natural, even if they left while it was being made.
      void saveGlam({ lookId: GLOW_UP_ID, lookName: 'Glow-up', kind: 'look', urls: [uri] });
      if (live.current) setAfter(uri);
    } catch (e) {
      if (!live.current) return;
      if (e instanceof GlowUpUsedError) return doneRef.current();
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      if (live.current) setWorking(false);
    }
  }, [selfieUri]);

  // With Premium and their OK from onboarding it starts by itself, once: a second request would be refused.
  // The free scan waits for a tap, since it's the only one they get.
  const auto = premium && allowed;
  if (auto && !working && !after && !error) setWorking(true);
  useEffect(() => {
    if (!auto || started.current) return;
    started.current = true;
    void make();
  }, [auto, make]);

  const start = () => {
    started.current = true;
    if (!allowed) onAllow();
    setError(null);
    setWorking(true);
    void make();
  };

  const title = after ? 'Your glow-up' : working ? 'Creating your glow-up' : error ? 'That didn’t work' : unlocked ? 'See your glow-up' : 'Your glow-up is waiting';
  const hint = after
    ? 'Drag across the photo to compare.'
    : working
      ? 'This usually takes under a minute.'
      : (error ??
        (premium
          ? 'See yourself on your best skin day: clearer, calmer and glowing. Still you.'
          : freeScan
            ? `${INVITES_FOR_SCAN} friends signed up with your code, so this scan is free.`
            : 'The glow-up scan is a Premium feature. See this photo of you with clearer, glowing skin.'));

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.body} bounces={false} scrollEnabled={!after}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
        {after ? (
          <Compare before={selfieUri} after={after} />
        ) : (
          <View style={[styles.frame, !unlocked && styles.frameSmall]}>
            <Image source={{ uri: selfieUri }} style={styles.photo} resizeMode="cover" accessibilityLabel="Your selfie" />
            {working && <GeneratingOverlay messages={MESSAGES} />}
            {!unlocked && (
              <View style={styles.lock}>
                <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={13} tintColor="#fff" fallback={null} />
                <Text style={styles.lockText}>Premium</Text>
              </View>
            )}
          </View>
        )}
        {after && <Text style={styles.fine}>AI preview of clearer skin. Real results vary.</Text>}
        {!unlocked && !after && <InviteForScan email={email} joined={joined} />}
        {unlocked && !after && !working && !allowed && (
          <Text style={styles.fine}>
            Tapping the button sends this selfie to our third-party AI provider to make the preview. It isn’t used to identify you.
          </Text>
        )}
      </ScrollView>
      <View style={styles.footer}>
        {after ? (
          <Cta label="Continue" onPress={onDone} />
        ) : working ? null : (
          <Cta
            label={!unlocked ? 'Run it with Premium' : error ? 'Try again' : premium ? 'Show me' : 'Use my free scan'}
            onPress={unlocked ? start : onPremium}
          />
        )}
        {!after && (
          <Pressable onPress={onDone} hitSlop={10} style={styles.skip} accessibilityRole="button">
            <Text style={styles.skipText}>{unlocked ? 'Skip' : 'Not now'}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** How many friends have joined with their code, checked again each time they come back to the app. */
function useInvites(email: string, premium: boolean) {
  const [state, setState] = useState({ joined: 0, freeScan: false });
  useEffect(() => {
    if (premium) return;
    let live = true;
    const check = async () => {
      const [joined, status] = await Promise.all([myReferralCount(), inviteScanStatus()]);
      if (live) setState({ joined, freeScan: status === 'available' });
    };
    void registerMyCode(email).then(check, check);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void check());
    return () => {
      live = false;
      sub.remove();
    };
  }, [email, premium]);
  return state;
}

/** The free way in: send your code, and 3 sign-ups make one scan. */
function InviteForScan({ email, joined }: { email: string; joined: number }) {
  const styles = useStyles();
  const code = referralCodeFor(email);
  return (
    <View style={styles.invite}>
      <Text style={styles.inviteTitle}>Or get 1 free scan</Text>
      <Text style={styles.inviteText}>Send your code to friends. When {INVITES_FOR_SCAN} of them sign up with it, your scan is free.</Text>
      <View style={styles.dots}>
        {Array.from({ length: INVITES_FOR_SCAN }, (_, i) => (
          <View key={i} style={[styles.dot, i < joined && styles.dotOn]} />
        ))}
      </View>
      <Text style={styles.inviteCount}>{Math.min(joined, INVITES_FOR_SCAN)} of {INVITES_FOR_SCAN} signed up</Text>
      <PressableScale
        style={styles.share}
        onPress={() => Share.share({ message: `Join me on Baddies 💄 Use my invite code ${code} when you sign up.` })}
        accessibilityRole="button"
      >
        <Text style={styles.shareText}>Send code {code}</Text>
      </PressableScale>
    </View>
  );
}

function Cta({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <PressableScale style={styles.cta} onPress={onPress} accessibilityRole="button">
      <Text style={styles.ctaText}>{label}</Text>
    </PressableScale>
  );
}

/** Before on the left, after on the right, split where your finger is. */
function Compare({ before, after }: { before: string; after: string }) {
  const styles = useStyles();
  const [width, setWidth] = useState(0);
  const [split, setSplit] = useState(0.5);
  const x = width * split;
  const move = (at: number) => width > 0 && setSplit(Math.min(1, Math.max(0, at / width)));
  return (
    <FadeIn duration={700} distance={0}>
      <View
        style={styles.frame}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => move(e.nativeEvent.locationX)}
        onResponderMove={(e) => move(e.nativeEvent.locationX)}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Before and after photo"
        accessibilityValue={{ min: 0, max: 100, now: Math.round((1 - split) * 100), text: `${Math.round((1 - split) * 100)}% after` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          setSplit((s) => Math.min(1, Math.max(0, s + (e.nativeEvent.actionName === 'increment' ? -0.25 : 0.25))))
        }
      >
        {/* Touches must land on the frame itself, so positions are measured from its edge. */}
        <View style={styles.photo} pointerEvents="none">
          <Image source={{ uri: after }} style={styles.photo} resizeMode="cover" />
          <View style={[styles.beforeClip, { width: x }]}>
            <Image source={{ uri: before }} style={{ width, height: '100%' }} resizeMode="cover" />
          </View>
          <View style={[styles.line, { left: x - 1.5 }]} />
          <View style={[styles.knob, { left: x - 20 }]}>
            <SymbolView name={{ ios: 'arrow.left.and.right', android: 'swap_horiz', web: 'swap_horiz' }} size={18} tintColor="#1c1216" />
          </View>
          {split > 0.25 && <Text style={[styles.tag, styles.tagLeft]}>Before</Text>}
          {split < 0.75 && <Text style={[styles.tag, styles.tagRight]}>After</Text>}
        </View>
      </View>
    </FadeIn>
  );
}

const useStyles = createStyles((colors) => ({
  root: { flex: 1 },
  body: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 12 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '600', color: colors.ink, letterSpacing: -0.6, textAlign: 'center' },
  hint: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 8, marginBottom: 20, textAlign: 'center' },
  frame: { width: '100%', aspectRatio: 3 / 4, borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill },
  frameSmall: { width: '56%', alignSelf: 'center' },
  lock: {
    position: 'absolute', top: 12, left: 12, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6,
    borderRadius: 999, backgroundColor: 'rgba(20,12,16,0.6)',
  },
  lockText: { color: '#fff', fontSize: 13, fontWeight: '600' },
  invite: {
    alignItems: 'center', marginTop: 20, padding: 18, borderRadius: 24, borderCurve: 'continuous', backgroundColor: colors.roseTint,
    borderWidth: 1, borderColor: colors.roseSoft,
  },
  inviteTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  inviteText: { fontSize: 14, lineHeight: 20, color: colors.muted, textAlign: 'center', marginTop: 4 },
  dots: { flexDirection: 'row', gap: 8, marginTop: 14 },
  dot: { width: 44, height: 6, borderRadius: 3, backgroundColor: colors.roseSoft },
  dotOn: { backgroundColor: colors.rose },
  inviteCount: { fontSize: 13, color: colors.muted, marginTop: 8 },
  share: { marginTop: 14, borderRadius: 999, paddingVertical: 12, paddingHorizontal: 22, backgroundColor: colors.inverse },
  shareText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  photo: { width: '100%', height: '100%' },
  beforeClip: { position: 'absolute', top: 0, bottom: 0, left: 0, overflow: 'hidden' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: '#fff' },
  knob: {
    position: 'absolute', top: '50%', marginTop: -20, width: 40, height: 40, borderRadius: 20, backgroundColor: '#fff',
    alignItems: 'center', justifyContent: 'center',
  },
  tag: {
    position: 'absolute', bottom: 16, color: '#fff', fontSize: 13, fontWeight: '600', backgroundColor: 'rgba(20,12,16,0.55)',
    borderRadius: 12, overflow: 'hidden', paddingHorizontal: 12, paddingVertical: 5,
  },
  tagLeft: { left: 16 },
  tagRight: { right: 16 },
  fine: { color: colors.muted, fontSize: 13, lineHeight: 18, textAlign: 'center', marginTop: 12 },
  footer: { paddingHorizontal: 24, paddingTop: 8, paddingBottom: 12, gap: 6 },
  cta: { backgroundColor: colors.rose, borderRadius: 999, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '600' },
  skip: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  skipText: { color: colors.muted, fontSize: 15, fontWeight: '500' },
}));
