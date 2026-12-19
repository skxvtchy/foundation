import { requireOptionalNativeModule } from 'expo';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Linking, Pressable, Share, Text, View } from 'react-native';
import { useApp } from '../AppDataContext';
import { FadeIn, PressableScale } from '../components/Motion';
import { Screen } from '../components/Screen';
import { today } from '../dates';
import { pickPhoto, savePhoto } from '../photos';
import { createStyles, useTheme } from '../theme';
import { ScanAngle } from '../useAppData';
import { INVITES_FOR_SCAN, inviteScanStatus, myReferralCount, referralCodeFor, registerMyCode, spendInviteScan } from '../referral';
import { useSubscription } from '../SubscriptionContext';
import { ENGAGE_NEEDED, FOLLOWS_NEEDED, SocialScan, socialScanStatus, spendSocialScan } from '../socialScan';

// expo-camera's native code only exists in builds made after it was added; older builds fall back to uploads.
type CameraModule = typeof import('expo-camera');
const Cam: CameraModule | null = requireOptionalNativeModule('ExpoCamera')
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('expo-camera') as CameraModule)
  : null;

type Angle = { key: ScanAngle; prompt: string; icon: SymbolViewProps['name'] };
const ALL_ANGLES: Angle[] = [
  { key: 'front', prompt: 'Look straight ahead', icon: { ios: 'circle', android: 'radio_button_unchecked', web: 'radio_button_unchecked' } },
  { key: 'left', prompt: 'Slowly turn left', icon: { ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' } },
  { key: 'right', prompt: 'Now turn right', icon: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' } },
  { key: 'up', prompt: 'Tilt your chin up', icon: { ios: 'arrow.up', android: 'arrow_upward', web: 'arrow_upward' } },
  { key: 'down', prompt: 'Tilt your chin down', icon: { ios: 'arrow.down', android: 'arrow_downward', web: 'arrow_downward' } },
];
// A regular scan is one front photo; ?full=1 asks for all five angles.
const AnglesContext = createContext<Angle[]>([]);
const useAngles = () => useContext(AnglesContext);

const HOLD_MS = 1600; // how long each pose is held before its photo is taken
const TICKS = 60;
const RING = 290;

/**
 * Face scan, Face ID style: a round camera view and a ring of ticks. Each pose is held for a moment
 * and its photo taken automatically. Photos can be uploaded instead (and must be where there's no camera).
 */
export default function ScanRoute() {
  const { entries, saveEntry, profile, setProfile } = useApp();
  const { full } = useLocalSearchParams<{ full?: string }>();
  const { active } = useSubscription();
  // The face scan is Premium; inviting 3 friends (from 3 different phones) unlocks one free scan.
  const [status, setStatus] = useState<'checking' | 'free' | 'social' | 'locked'>('checking');
  const access = active ? 'premium' : status;
  useEffect(() => {
    if (active) return;
    let live = true;
    // Either free scan works: 3 invites, or 5 follows + 5 likes/comments.
    Promise.all([inviteScanStatus(), socialScanStatus()]).then(([inv, soc]) => {
      if (live) setStatus(inv === 'available' ? 'free' : soc.status === 'available' ? 'social' : 'locked');
    });
    return () => {
      live = false;
    };
  }, [active]);
  const ANGLES = full ? ALL_ANGLES : ALL_ANGLES.slice(0, 1);
  const [shots, setShots] = useState<Partial<Record<ScanAngle, string>>>({});
  const [cameraOk, setCameraOk] = useState(!!Cam);
  const idx = ANGLES.findIndex((a) => !shots[a.key]);
  const done = idx === -1;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const add = async (angle: ScanAngle, tempUri: string) => {
    const uri = await savePhoto(tempUri);
    setShots((s) => ({ ...s, [angle]: uri }));
  };

  const upload = async () => {
    if (done) return;
    const p = await pickPhoto('library');
    if (p) await add(ANGLES[idx].key, p.uri);
  };

  const save = () => {
    if (!shots.front) return;
    if (access === 'free') void spendInviteScan();
    if (access === 'social') void spendSocialScan();
    const existing = entries.find((e) => e.date === today() && !e.lookId);
    const { front, ...rest } = shots;
    // Your newest front photo becomes the selfie used across the app (try-on and more).
    if (profile && front) setProfile({ ...profile, selfieUri: front });
    saveEntry(
      existing
        ? { ...existing, photoUri: front, scan: rest }
        : { id: String(Date.now()), date: today(), photoUri: front, note: '', productIds: [], scan: rest },
    );
    close();
  };

  if (access === 'checking') {
    return (
      <Screen bg="#000">
        <ActivityIndicator style={{ marginTop: 80 }} color="#fff" />
      </Screen>
    );
  }
  if (access === 'locked') return <ScanLocked email={profile?.email} onCancel={close} />;

  return (
    <AnglesContext.Provider value={ANGLES}>
    <Screen bg="#000">
      {Cam && cameraOk && !done ? (
        <LiveScan
          Cam={Cam}
          angle={idx}
          onShot={(uri) => add(ANGLES[idx].key, uri)}
          onUnavailable={() => setCameraOk(false)}
          onUpload={upload}
          onCancel={close}
          shots={shots}
        />
      ) : (
        <StillScan shots={shots} idx={idx} done={done} onUpload={upload} onCancel={close} onSave={save} onRetake={() => setShots({})} />
      )}
    </Screen>
    </AnglesContext.Provider>
  );
}

/** The ring of ticks around the circle: each pose lights its fifth of the ring as it's held. */
function TickRing({ progress, active }: { progress: number; active: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const lit = Math.round(progress * TICKS);
  return (
    <View style={styles.ring} pointerEvents="none">
      {Array.from({ length: TICKS }, (_, i) => (
        <View
          key={i}
          style={[
            styles.tick,
            { transform: [{ rotate: `${(i / TICKS) * 360}deg` }, { translateY: -RING / 2 + 2 }] },
            i < lit && { backgroundColor: colors.good, height: 16 },
            !active && i >= lit && { opacity: 0.35 },
          ]}
        />
      ))}
    </View>
  );
}

function LiveScan({
  Cam, angle, shots, onShot, onUnavailable, onUpload, onCancel,
}: {
  Cam: CameraModule;
  angle: number;
  shots: Partial<Record<ScanAngle, string>>;
  onShot: (uri: string) => void;
  onUnavailable: () => void;
  onUpload: () => void;
  onCancel: () => void;
}) {
  const ANGLES = useAngles();
  const styles = useStyles();
  const [permission, requestPermission] = Cam.useCameraPermissions();
  const camera = useRef<InstanceType<CameraModule['CameraView']>>(null);
  const [ready, setReady] = useState(false);
  const [held, setHeld] = useState(0); // 0..1 for the current pose
  const doneCount = Object.keys(shots).length;

  // Hold each pose for a moment, then take its photo without a shutter sound.
  useEffect(() => {
    if (!ready || !permission?.granted) return;
    let cancelled = false;
    const start = Date.now();
    const timer = setInterval(() => {
      const t = Math.min(1, (Date.now() - start) / HOLD_MS);
      setHeld(t);
      if (t >= 1) {
        clearInterval(timer);
        camera.current
          ?.takePictureAsync({ quality: 0.8, shutterSound: false })
          .then((p) => {
            if (!cancelled && p?.uri) {
              setHeld(0);
              onShot(p.uri);
            }
          })
          .catch(() => !cancelled && onUnavailable());
      }
    }, 60);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when the pose changes
  }, [angle, ready, permission?.granted]);

  if (!permission) return <View style={{ flex: 1 }} />;
  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={34} tintColor="#fff" />
        <Text style={styles.prompt}>Allow the camera to scan</Text>
        <Text style={styles.hint}>Your photos stay on your phone.</Text>
        <PressableScale
          style={styles.whiteBtn}
          onPress={() => (permission.canAskAgain ? requestPermission() : Linking.openSettings())}
          accessibilityRole="button"
        >
          <Text style={styles.whiteBtnText}>{permission.canAskAgain ? 'Allow camera' : 'Open Settings'}</Text>
        </PressableScale>
        <Footer onUpload={onUpload} onCancel={onCancel} />
      </View>
    );
  }

  const a = ANGLES[angle];
  return (
    <View style={styles.center}>
      <Text style={styles.step}>{doneCount + 1} of {ANGLES.length}</Text>
      <FadeIn key={a.key} style={styles.promptRow}>
        {a.key !== 'front' && <SymbolView name={a.icon} size={20} tintColor="#fff" />}
        <Text style={styles.prompt}>{a.prompt}</Text>
      </FadeIn>
      <View style={styles.stage}>
        <View style={styles.circle}>
          <Cam.CameraView
            ref={camera}
            style={{ flex: 1 }}
            facing="front"
            mirror
            onCameraReady={() => setReady(true)}
            onMountError={onUnavailable}
          />
        </View>
        <TickRing progress={(doneCount + held) / ANGLES.length} active />
      </View>
      <Text style={styles.hint}>Hold still for a moment at each step</Text>
      <Footer onUpload={onUpload} onCancel={onCancel} />
    </View>
  );
}

function StillScan({
  shots, idx, done, onUpload, onCancel, onSave, onRetake,
}: {
  shots: Partial<Record<ScanAngle, string>>;
  idx: number;
  done: boolean;
  onUpload: () => void;
  onCancel: () => void;
  onSave: () => void;
  onRetake: () => void;
}) {
  const styles = useStyles();
  const ANGLES = useAngles();
  const count = Object.keys(shots).length;
  const a = done ? null : ANGLES[idx];
  return (
    <View style={styles.center}>
      <Text style={styles.step}>{done ? 'Scan complete' : `${count + 1} of ${ANGLES.length}`}</Text>
      <Text style={styles.prompt}>{done ? 'Looking good' : `Upload: ${a!.prompt.toLowerCase()}`}</Text>
      <View style={styles.stage}>
        <View style={[styles.circle, styles.circleEmpty]}>
          {shots.front ? (
            <Image source={{ uri: shots.front }} style={{ flex: 1 }} />
          ) : (
            <SymbolView name={{ ios: 'faceid', android: 'face', web: 'face' }} size={70} tintColor="rgba(255,255,255,0.5)" />
          )}
        </View>
        <TickRing progress={count / ANGLES.length} active={false} />
        {done && (
          <View style={styles.doneBadge}>
            <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={22} weight="bold" tintColor="#fff" />
          </View>
        )}
      </View>
      {done ? (
        <View style={styles.footer}>
          <PressableScale style={styles.whiteBtn} onPress={onSave} accessibilityRole="button">
            <Text style={styles.whiteBtnText}>Save scan</Text>
          </PressableScale>
          <Pressable onPress={onRetake} style={styles.textBtn} accessibilityRole="button">
            <Text style={styles.textBtnText}>Scan again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {!Cam && <Text style={styles.hint}>The camera scan needs the latest app build. You can upload photos for now.</Text>}
          <View style={styles.footer}>
            <PressableScale style={styles.whiteBtn} onPress={onUpload} accessibilityRole="button">
              <SymbolView name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} size={16} tintColor="#0D0D0D" />
              <Text style={styles.whiteBtnText}>Upload photo</Text>
            </PressableScale>
            {count > 0 ? (
              <Pressable onPress={onSave} style={styles.textBtn} accessibilityRole="button">
                <Text style={styles.textBtnText}>Save with {count} of {ANGLES.length}</Text>
              </Pressable>
            ) : (
              <Pressable onPress={onCancel} style={styles.textBtn} accessibilityRole="button">
                <Text style={styles.textBtnText}>Cancel</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
    </View>
  );
}

function Footer({ onUpload, onCancel }: { onUpload: () => void; onCancel: () => void }) {
  const styles = useStyles();
  return (
    <View style={[styles.footer, styles.footerRow]}>
      <Pressable onPress={onCancel} style={styles.textBtn} accessibilityRole="button">
        <Text style={styles.textBtnText}>Cancel</Text>
      </Pressable>
      <Pressable onPress={onUpload} style={styles.textBtn} accessibilityRole="button">
        <Text style={styles.textBtnText}>Upload photos instead</Text>
      </Pressable>
    </View>
  );
}

const CIRCLE = RING - 34;
const useStyles = createStyles(() => ({
  center: { flex: 1, alignItems: 'center', paddingTop: 40, paddingHorizontal: 24 },
  step: { color: 'rgba(255,255,255,0.55)', fontSize: 14, fontVariant: ['tabular-nums'] },
  promptRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 },
  prompt: { color: '#fff', fontSize: 24, fontWeight: '500', textAlign: 'center', marginTop: 10, letterSpacing: -0.3 },
  stage: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center', marginTop: 44 },
  circle: { width: CIRCLE, height: CIRCLE, borderRadius: CIRCLE / 2, overflow: 'hidden', backgroundColor: '#111' },
  circleEmpty: { alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  tick: { position: 'absolute', width: 3, height: 11, borderRadius: 1.5, backgroundColor: 'rgba(255,255,255,0.45)' },
  doneBadge: {
    position: 'absolute', bottom: 8, width: 44, height: 44, borderRadius: 22, backgroundColor: '#4E8A6C',
    alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#000',
  },
  hint: { color: 'rgba(255,255,255,0.6)', fontSize: 14, textAlign: 'center', marginTop: 36, lineHeight: 20 },
  footer: { position: 'absolute', left: 20, right: 20, bottom: 16, gap: 6 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between' },
  whiteBtn: {
    flexDirection: 'row', gap: 8, height: 56, borderRadius: 999, backgroundColor: '#fff', alignItems: 'center',
    justifyContent: 'center', alignSelf: 'stretch', marginTop: 30,
  },
  whiteBtnText: { color: '#0D0D0D', fontSize: 16, fontWeight: '600' },
  textBtn: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 8 },
  textBtnText: { color: 'rgba(255,255,255,0.8)', fontSize: 15 },
}));

/** Shown without Premium: get Premium, or invite 3 friends for one free scan. */
function ScanLocked({ email, onCancel }: { email?: string; onCancel: () => void }) {
  const styles = useLockStyles();
  const [joined, setJoined] = useState(0);
  const code = email ? referralCodeFor(email) : null;
  const [social, setSocial] = useState<SocialScan | null>(null);
  useEffect(() => {
    let live = true;
    socialScanStatus().then((s) => live && setSocial(s));
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => {
    if (!email) return;
    let live = true;
    void registerMyCode(email).then(myReferralCount).then((n) => live && setJoined(n));
    return () => {
      live = false;
    };
  }, [email]);
  const left = Math.max(0, INVITES_FOR_SCAN - joined);
  return (
    <Screen bg="#000">
      <View style={styles.body}>
        <SymbolView name={{ ios: 'faceid', android: 'face', web: 'face' }} size={64} tintColor="#fff" fallback={null} />
        <Text style={styles.title}>Face scan is Premium</Text>
        <Text style={styles.text}>Scan from every angle and track your skin over time. Get Premium, or invite friends for a free scan.</Text>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Invite {INVITES_FOR_SCAN} friends, get a free scan</Text>
          <View style={styles.dots}>
            {Array.from({ length: INVITES_FOR_SCAN }, (_, i) => (
              <View key={i} style={[styles.dot, i < joined && styles.dotOn]} />
            ))}
          </View>
          <Text style={styles.cardSub}>
            {left === 0 ? 'Unlocked! Open the scan again.' : `${joined} of ${INVITES_FOR_SCAN} joined · each friend counts once, from their own phone`}
          </Text>
          {code && (
            <Pressable
              style={styles.shareBtn}
              onPress={() => Share.share({ message: `Join me on Baddies 💄 Use my invite code ${code} when you sign up.` })}
              accessibilityRole="button"
            >
              <Text style={styles.shareText}>Share code {code}</Text>
            </Pressable>
          )}
        </View>

        {/* Or get involved: follow 5 people and like or comment on 5 posts */}
        {social && social.status !== 'used' && (
          <View style={[styles.card, { marginTop: 12 }]}>
            <Text style={styles.cardTitle}>Or follow {FOLLOWS_NEEDED} people and like or comment on {ENGAGE_NEEDED} posts</Text>
            <Text style={styles.cardSub}>
              {Math.min(social.follows, FOLLOWS_NEEDED)} of {FOLLOWS_NEEDED} followed · {Math.min(social.engaged, ENGAGE_NEEDED)} of {ENGAGE_NEEDED} posts
            </Text>
            <Pressable style={styles.shareBtn} onPress={() => router.push('/explore')} accessibilityRole="button">
              <Text style={styles.shareText}>Go to Explore</Text>
            </Pressable>
          </View>
        )}
      </View>
      <View style={styles.footer}>
        <PressableScale style={styles.primary} onPress={() => router.push('/paywall')} accessibilityRole="button">
          <Text style={styles.primaryText}>Get Premium</Text>
        </PressableScale>
        <Pressable style={styles.textBtn} onPress={onCancel} accessibilityRole="button">
          <Text style={styles.textBtnText}>Not now</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const useLockStyles = createStyles(() => ({
  body: { flex: 1, alignItems: 'center', paddingTop: 60, paddingHorizontal: 24 },
  title: { color: '#fff', fontSize: 26, fontWeight: '600', marginTop: 22, textAlign: 'center' },
  text: { color: 'rgba(255,255,255,0.65)', fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 10 },
  card: { alignSelf: 'stretch', marginTop: 32, padding: 18, borderRadius: 20, borderCurve: 'continuous', backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center' },
  cardTitle: { color: '#fff', fontSize: 16, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: 8, marginTop: 14 },
  dot: { width: 44, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)' },
  dotOn: { backgroundColor: '#fff' },
  cardSub: { color: 'rgba(255,255,255,0.6)', fontSize: 13, textAlign: 'center', marginTop: 10 },
  shareBtn: { marginTop: 14, borderRadius: 999, paddingVertical: 11, paddingHorizontal: 20, backgroundColor: '#fff' },
  shareText: { color: '#0D0D0D', fontSize: 15, fontWeight: '600' },
  primary: { height: 56, borderRadius: 999, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#0D0D0D', fontSize: 16, fontWeight: '600' },
  footer: { paddingHorizontal: 20, paddingBottom: 16, gap: 6 },
  textBtn: { alignSelf: 'center', paddingVertical: 12, paddingHorizontal: 8 },
  textBtnText: { color: 'rgba(255,255,255,0.8)', fontSize: 15 },
}));
