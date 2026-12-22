import { File } from 'expo-file-system';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, View } from 'react-native';
import { deletePhoto, PickedPhoto, pickPhoto, savePhoto } from '../photos';
import { guessMime } from '../mime';
import { GlamHistory } from './GlamHistory';
import { GlowUpCard } from './GlowUpCard';
import {
  FACE_FEATURES, FEATURE_LABEL, FeatureScore, PotentialScan, ensurePotentialConsent, loadScans, ratePotential, saveScans,
} from '../potential';
import { createStyles, useTheme } from '../theme';
import { LOOK_IMAGES } from '../data/looks';
import { Image } from './CachedImage';
import { GeneratingOverlay } from './GeneratingOverlay';
import { FadeIn, PressableScale } from './Motion';
import { ScanSource, ScanStart } from './ScanStart';
import { ScanSkeleton } from './Skeleton';

/** The example scores floating over the sample photo. */
const SAMPLE = [
  { label: 'Hydration', score: 82, pos: { top: 70, right: 14 } },
  { label: 'Clarity', score: 91, pos: { top: 150, left: 14 } },
  { label: 'Pores', score: 76, pos: { top: 220, right: 22 } },
  { label: 'Under-eyes', score: 68, pos: { bottom: 22, left: 22 } },
];

/**
 * Glam's Natural tab: upload a bare-faced selfie, get a percentage for each part of your skin and
 * features (100% means nothing to improve) and a comment on what would help.
 */
export function PotentialView({ latestPhotoUri }: { latestPhotoUri?: string }) {
  const { colors } = useTheme();
  const styles = useStyles();
  /** Every scan, newest first, and which one is open. */
  const [scans, setScans] = useState<PotentialScan[]>([]);
  const [openAt, setOpenAt] = useState<string | null>(null);
  const scan = scans.find((s) => s.at === openAt) ?? scans[0] ?? null;
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [loaded, setLoaded] = useState(false);
  /** The photo being scored right now. */
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Your scans, saved on the phone.
  useEffect(() => {
    loadScans().then((s) => {
      setScans(s);
      setLoaded(true);
    });
  }, []);

  const start = async (source: ScanSource) => {
    if (pending) return;
    if (!(await ensurePotentialConsent())) return;
    const p: PickedPhoto | null =
      source === 'latest'
        ? latestPhotoUri ? { uri: latestPhotoUri, mimeType: guessMime(latestPhotoUri) } : null
        : await pickPhoto(source, true, source === 'camera');
    if (!p) return;
    setError(null);
    setPending(p.uri);
    try {
      const result = await ratePotential(p.base64 ?? (await new File(p.uri).base64()), p.mimeType);
      const photoUri = await savePhoto(p.uri);
      const next: PotentialScan = { ...result, photoUri, at: new Date().toISOString() };
      const all = [next, ...scans];
      setScans(all);
      setOpenAt(next.at);
      await saveScans(all);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPending(null);
    }
  };

  const newScan = () =>
    Alert.alert('New scan', 'Bare face, soft daylight, hair back, no filter.', [
      ...(latestPhotoUri ? [{ text: 'Use my latest photo', onPress: () => start('latest') }] : []),
      { text: 'Upload photo', onPress: () => start('library') },
      { text: 'Take selfie', onPress: () => start('camera') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  const open = (at: string) => {
    setError(null);
    setOpenAt(at);
    scroller.current?.scrollTo({ y: 0, animated: true });
  };
  const confirmDelete = (s: PotentialScan) =>
    Alert.alert('Delete this scan?', 'Its photo and scores are removed from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          const rest = scans.filter((x) => x.at !== s.at);
          setScans(rest);
          void saveScans(rest);
          deletePhoto(s.photoUri);
        },
      },
    ]);

  if (!loaded) return <ScanSkeleton aspect={3 / 4} />;

  const photo = pending ?? scan?.photoUri;
  /** The scan before the open one, and the lowest scores worth working on first. */
  const before = scan ? scans[scans.indexOf(scan) + 1] : undefined;
  const focus = scan ? scan.features.filter((f) => f.score < 85).sort((a, b) => a.score - b.score).slice(0, 3) : [];
  return (
    <ScrollView ref={scroller} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      {!photo ? (
        // No scan yet: what you'll get
        <FadeIn>
          {/* A sample scan: a bare-skin photo with scores floating over it, so it's clear what you'll get */}
          <View style={styles.sample}>
            <Image source={LOOK_IMAGES['glass-skin']} style={styles.photo} resizeMode="cover" />
            <View style={styles.sampleShade} />
            {SAMPLE.map((c) => (
              <View key={c.label} style={[styles.chip, c.pos]}>
                <View style={[styles.chipDot, { backgroundColor: c.score >= 85 ? colors.good : colors.rose }]} />
                <Text style={styles.chipText}>{c.label}</Text>
                <Text style={styles.chipScore}>{c.score}%</Text>
              </View>
            ))}
            <View style={styles.sampleBadge}>
              <Text style={styles.sampleBadgeText}>Example</Text>
            </View>
          </View>
          <Text style={styles.introTitle}>See your natural potential</Text>
          <Text style={styles.introSub}>
            A bare-faced selfie gets you 18 scores, from pores and hydration to brows and lips, and what would lift each one.
          </Text>
          <ScanStart latestPhotoUri={latestPhotoUri} onStart={start} />
        </FadeIn>
      ) : (
        <>
          <View style={styles.photoWrap}>
            <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
            {pending ? <GeneratingOverlay title="Reading your features" /> : scan && <Dial score={scan.overall} />}
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          {scan && !pending && (
            <FadeIn key={scan.at}>
              <Text style={styles.kicker}>
                Scanned {shortDate(scan.at)}
                {before && ` · ${change(scan.overall - before.overall)} since ${shortDate(before.at)}`}
              </Text>
              <Text style={styles.title}>Natural potential</Text>
              {!!scan.summary && <Text style={styles.summary}>{scan.summary}</Text>}

              {focus.length > 0 && (
                <>
                  <Text style={styles.group}>Start with these</Text>
                  <View style={{ gap: 10 }}>
                    {focus.map((f) => (
                      <View key={f.key} style={styles.focus}>
                        <View style={styles.featureHead}>
                          <Text style={styles.focusName}>{FEATURE_LABEL[f.key] ?? f.key}</Text>
                          <Text style={styles.focusScore}>{f.score}%</Text>
                        </View>
                        <Text style={styles.focusTip}>{f.comment}</Text>
                      </View>
                    ))}
                  </View>
                </>
              )}
              {[
                { title: 'Skin', rows: scan.features.filter((f) => !FACE_FEATURES.includes(f.key)) },
                { title: 'Brows, lashes and lips', rows: scan.features.filter((f) => FACE_FEATURES.includes(f.key)) },
              ].map((g) => (
                <View key={g.title}>
                  <Text style={styles.group}>{g.title}</Text>
                  <View style={styles.list}>
                    {g.rows.map((f, i) => <Row key={f.key} f={f} first={i === 0} />)}
                  </View>
                </View>
              ))}
            </FadeIn>
          )}

          <PressableScale style={[styles.primary, !!pending && { opacity: 0.5 }]} disabled={!!pending} onPress={newScan} accessibilityRole="button">
            <Text style={styles.primaryText}>{pending ? 'Scanning…' : 'New scan'}</Text>
          </PressableScale>
          <Text style={styles.disclaimer}>
            Scores are AI estimates from one photo, not a diagnosis. For best results use a bare face in soft daylight.
            Your photo is sent to Anthropic to read it.
          </Text>
        </>
      )}
      {!photo && error && <Text style={styles.error}>{error}</Text>}

      <GlowUpCard />

      <Text style={styles.group}>Your history</Text>
      {scans.length === 0 ? (
        <Text style={styles.historyEmpty}>Each scan you do is saved here, so you can see your skin change.</Text>
      ) : (
        <View style={styles.history}>
          {scans.map((s) => (
            <Pressable
              key={s.at}
              style={styles.historyCell}
              disabled={!!pending}
              onPress={() => open(s.at)}
              onLongPress={() => confirmDelete(s)}
              accessibilityRole="button"
              accessibilityLabel={`Scan from ${shortDate(s.at)}, ${s.overall} percent`}
              accessibilityHint="Opens it. Press and hold to delete."
              accessibilityState={{ selected: s.at === scan?.at }}
            >
              <Image source={{ uri: s.photoUri }} style={[styles.historyImg, s.at === scan?.at && styles.historyOn]} resizeMode="cover" />
              <View style={styles.historyScore}>
                <Text style={styles.historyScoreText}>{s.overall}%</Text>
              </View>
              <Text style={styles.historyDate}>{shortDate(s.at)}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {/* Everything else made of you: the glow-up and every makeup look */}
      <GlamHistory title="Your glow-up and looks" everything quiet />
    </ScrollView>
  );
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

const change = (d: number) => (d === 0 ? 'no change' : `${d > 0 ? 'up' : 'down'} ${Math.abs(d)}`);

const TICKS = 48;
/** Your overall score over the photo, in a ring of ticks lit up to the percentage. */
function Dial({ score }: { score: number }) {
  const styles = useStyles();
  return (
    <View style={styles.dial} accessible accessibilityLabel={`${score} percent`}>
      {Array.from({ length: TICKS }, (_, i) => (
        <View key={i} style={[styles.tickArm, { transform: [{ rotate: `${(i * 360) / TICKS}deg` }] }]}>
          <View style={[styles.tick, i < Math.round((score / 100) * TICKS) && styles.tickOn]} />
        </View>
      ))}
      <Text style={styles.dialNum}>{score}</Text>
      <Text style={styles.dialText}>out of 100</Text>
    </View>
  );
}

/** One score: name, status and percentage on a bar. Tap for what would help. */
function Row({ f, first }: { f: FeatureScore; first: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const tone = f.score >= 85 ? colors.good : f.score >= 65 ? colors.rose : colors.bad;
  return (
    <Pressable
      style={[styles.feature, !first && styles.featureLine]}
      onPress={() => setOpen(!open)}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${FEATURE_LABEL[f.key] ?? f.key}, ${f.score} percent, ${f.status}`}
    >
      <View style={styles.featureHead}>
        <Text style={styles.featureName}>{FEATURE_LABEL[f.key] ?? f.key}</Text>
        <Text style={styles.status} numberOfLines={1}>{f.status}</Text>
        <Text style={[styles.featureScore, { color: tone }]}>{f.score}%</Text>
        <SymbolView
          name={open ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
          size={12} weight="semibold" tintColor={colors.tertiary} fallback={null}
        />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${f.score}%`, backgroundColor: tone }]} />
      </View>
      {open && <Text style={styles.tip}>{f.comment}</Text>}
    </Pressable>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 140 },
  sample: { borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', height: 340, backgroundColor: colors.fill },
  sampleShade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.08)' },
  chip: {
    position: 'absolute', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8,
    borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)',
    shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
  },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { color: '#0D0D0D', fontSize: 13, fontWeight: '600' },
  chipScore: { color: '#0D0D0D', fontSize: 13, fontWeight: '800' },
  sampleBadge: { position: 'absolute', top: 14, left: 14, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.45)' },
  sampleBadgeText: { color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  introTitle: { color: colors.ink, fontSize: 32, fontWeight: '600', letterSpacing: -0.7, lineHeight: 37, marginTop: 24 },
  introSub: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 8 },
  primary: {
    backgroundColor: colors.rose, borderRadius: 999, paddingVertical: 16, marginTop: 22,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  photoWrap: { borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill, aspectRatio: 3 / 4 },
  photo: { width: '100%', height: '100%' },
  summary: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 8 },
  group: { color: colors.ink, fontSize: 20, fontWeight: '500', letterSpacing: -0.2, marginTop: 32, marginBottom: 14 },
  kicker: { color: colors.muted, fontSize: 14, marginTop: 24 },
  title: { color: colors.ink, fontSize: 32, fontWeight: '600', letterSpacing: -0.7, marginTop: 2 },
  dial: { position: 'absolute', bottom: 16, right: 16, width: 132, height: 132, borderRadius: 66, backgroundColor: 'rgba(20,16,18,0.58)', alignItems: 'center', justifyContent: 'center' },
  tickArm: { position: 'absolute', top: 9, bottom: 9, width: 3, alignItems: 'center' },
  tick: { width: 2.5, height: 9, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)' },
  tickOn: { backgroundColor: '#FF8DB8' },
  dialNum: { color: '#fff', fontSize: 40, fontWeight: '600', letterSpacing: -1.2, lineHeight: 44 },
  dialText: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  focus: { borderRadius: 22, borderCurve: 'continuous', backgroundColor: colors.roseTint, borderWidth: 1, borderColor: colors.roseSoft, padding: 16 },
  focusName: { flex: 1, color: colors.ink, fontSize: 17, fontWeight: '600' },
  focusScore: { color: colors.rose, fontSize: 17, fontWeight: '600' },
  focusTip: { color: colors.ink, fontSize: 15, lineHeight: 21, marginTop: 6 },
  list: { borderRadius: 24, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16 },
  feature: { gap: 10, paddingVertical: 15 },
  featureLine: { borderTopWidth: 1, borderTopColor: colors.line },
  featureHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureName: { color: colors.ink, fontSize: 16, fontWeight: '500' },
  featureScore: { fontSize: 16, fontWeight: '600' },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.fill, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  tip: { color: colors.ink, fontSize: 15, lineHeight: 21 },
  status: { flex: 1, color: colors.muted, fontSize: 14, textAlign: 'right' },
  history: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  historyCell: { width: '33.333%', padding: 4, marginBottom: 6 },
  historyImg: { width: '100%', aspectRatio: 3 / 4, borderRadius: 16, borderCurve: 'continuous', backgroundColor: colors.fill },
  historyOn: { borderWidth: 3, borderColor: colors.rose },
  historyScore: { position: 'absolute', top: 12, left: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: 'rgba(0,0,0,0.55)' },
  historyScoreText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  historyDate: { color: colors.muted, fontSize: 12, marginTop: 5 },
  historyEmpty: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  error: { color: colors.bad, fontSize: 15, marginTop: 16, textAlign: 'center' },
  disclaimer: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 20 },
}));
