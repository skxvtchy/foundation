import { File } from 'expo-file-system';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { deletePhoto, pickPhoto, savePhoto } from '../photos';
import {
  FACE_FEATURES, FEATURE_LABEL, FeatureScore, PotentialScan, ensurePotentialConsent, loadLatestScan, ratePotential, saveLatestScan,
} from '../potential';
import { createStyles, useTheme } from '../theme';
import { LOOK_IMAGES } from '../data/looks';
import { Image } from './CachedImage';
import { GeneratingOverlay } from './GeneratingOverlay';
import { FadeIn, PressableScale } from './Motion';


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
export function PotentialView() {
  const { colors } = useTheme();
  const styles = useStyles();
  const [scan, setScan] = useState<PotentialScan | null>(null);
  const [loaded, setLoaded] = useState(false);
  /** The photo being scored right now. */
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Your latest scan, saved on the phone.
  useEffect(() => {
    loadLatestScan().then((s) => {
      setScan(s);
      setLoaded(true);
    });
  }, []);

  const start = async (source: 'camera' | 'library') => {
    if (pending) return;
    if (!(await ensurePotentialConsent())) return;
    const p = await pickPhoto(source, true, source === 'camera');
    if (!p) return;
    setError(null);
    setPending(p.uri);
    try {
      const result = await ratePotential(p.base64 ?? (await new File(p.uri).base64()), p.mimeType);
      const photoUri = await savePhoto(p.uri);
      const next: PotentialScan = { ...result, photoUri, at: new Date().toISOString() };
      if (scan) deletePhoto(scan.photoUri);
      setScan(next);
      await saveLatestScan(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPending(null);
    }
  };

  const newScan = () =>
    Alert.alert('New scan', 'Bare face, soft daylight, hair back, no filter.', [
      { text: 'Upload photo', onPress: () => start('library') },
      { text: 'Take selfie', onPress: () => start('camera') },
      { text: 'Cancel', style: 'cancel' },
    ]);

  if (!loaded) return null;

  const photo = pending ?? scan?.photoUri;
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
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
            Upload a bare-faced selfie. We score 18 things, from pores and hydration to brows and lips, and tell you
            what would get each one to 100%.
          </Text>
          <PressableScale style={styles.primary} onPress={() => start('library')} accessibilityRole="button">
            <SymbolView name={{ ios: 'photo.on.rectangle', android: 'photo_library', web: 'photo_library' }} size={18} tintColor="#fff" />
            <Text style={styles.primaryText}>Upload photo</Text>
          </PressableScale>
          <PressableScale style={styles.secondary} onPress={() => start('camera')} accessibilityRole="button">
            <SymbolView name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }} size={18} tintColor={colors.ink} />
            <Text style={styles.secondaryText}>Take selfie</Text>
          </PressableScale>
        </FadeIn>
      ) : (
        <>
          {/* The photo, with your overall score now and its potential */}
          <View style={styles.photoWrap}>
            <Image source={{ uri: photo }} style={styles.photo} resizeMode="cover" />
            {pending ? (
              <GeneratingOverlay title="Reading your features" />
            ) : (
              scan && (
                <View style={styles.scoreBar}>
                  <View style={[styles.scoreRing, { borderColor: scan.overall >= 85 ? colors.good : colors.rose }]}>
                    <Text style={styles.scoreNum}>{scan.overall}</Text>
                    <Text style={styles.scorePct}>%</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.scoreTitle}>Natural potential</Text>
                    <Text style={styles.scoreLabel}>
                      {scan.features.filter((f) => f.score >= 100).length} perfect ·{' '}
                      {scan.features.filter((f) => f.score < 100).length} to improve
                    </Text>
                  </View>
                </View>
              )
            )}
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          {scan && !pending && (
            <FadeIn>
              {!!scan.summary && <Text style={styles.summary}>{scan.summary}</Text>}
              <Text style={styles.group}>Skin</Text>
              <View style={styles.list}>
                {scan.features.filter((f) => !FACE_FEATURES.includes(f.key)).map((f) => (
                  <Row key={f.key} f={f} />
                ))}
              </View>
              <Text style={styles.group}>Features</Text>
              <View style={styles.list}>
                {scan.features.filter((f) => FACE_FEATURES.includes(f.key)).map((f) => (
                  <Row key={f.key} f={f} />
                ))}
              </View>
              <Text style={styles.when}>Scanned {new Date(scan.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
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
    </ScrollView>
  );
}

/** One score: name and status, a bar filled to the percentage, then what would help. */
function Row({ f }: { f: FeatureScore }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const perfect = f.score >= 100;
  const tone = f.score >= 85 ? colors.good : f.score >= 65 ? colors.rose : colors.bad;
  return (
    <View style={styles.feature}>
      <View style={styles.featureHead}>
        <Text style={styles.featureName}>{FEATURE_LABEL[f.key] ?? f.key}</Text>
        <Text style={[styles.featureScore, { color: tone }]}>{perfect ? 'Perfect' : `${f.score}%`}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${f.score}%`, backgroundColor: tone }]} />
      </View>
      <Text style={styles.tip}>
        {!!f.status && <Text style={styles.status}>{f.status}. </Text>}
        {f.comment}
      </Text>
    </View>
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
  introTitle: { color: colors.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.4, marginTop: 22 },
  introSub: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 8 },
  primary: {
    backgroundColor: colors.rose, borderRadius: 999, paddingVertical: 16, marginTop: 22,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  primaryText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondary: {
    borderRadius: 999, paddingVertical: 15, marginTop: 10, backgroundColor: colors.fill,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
  },
  secondaryText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  photoWrap: { borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill, aspectRatio: 3 / 4 },
  photo: { width: '100%', height: '100%' },
  scoreBar: {
    position: 'absolute', left: 14, right: 14, bottom: 14, borderRadius: 22, paddingVertical: 12,
    backgroundColor: 'rgba(20,16,18,0.62)', flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14,
  },
  scoreRing: { width: 72, height: 72, borderRadius: 36, borderWidth: 5, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  scoreNum: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  scorePct: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '700', marginTop: 6 },
  scoreTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  scoreLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600', marginTop: 2 },
  summary: { color: colors.ink, fontSize: 16, lineHeight: 23, marginTop: 20 },
  group: { color: colors.ink, fontSize: 20, fontWeight: '700', marginTop: 28 },
  list: { gap: 18, marginTop: 14 },
  feature: { gap: 7 },
  featureHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  featureName: { color: colors.ink, fontSize: 16, fontWeight: '700' },
  featureScore: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  track: { height: 10, borderRadius: 5, backgroundColor: colors.fill, flexDirection: 'row', overflow: 'hidden' },
  fill: { borderRadius: 5 },
  tip: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  status: { color: colors.ink, fontWeight: '600' },
  when: { color: colors.muted, fontSize: 13, marginTop: 20, textAlign: 'center' },
  error: { color: colors.bad, fontSize: 15, marginTop: 16, textAlign: 'center' },
  disclaimer: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 20 },
}));
