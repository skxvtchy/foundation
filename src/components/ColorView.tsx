import { File } from 'expo-file-system';
import { useEffect, useRef, useState } from 'react';
import { Alert, ImageSourcePropType, Pressable, ScrollView, Text, View } from 'react-native';
import { ColorScan, SEASONS, Season, Swatch, analyzeColors, loadColorScans, saveColorScans } from '../colorSeason';
import { LOOK_IMAGES } from '../data/looks';
import { Undertone } from '../data/undertone';
import { guessMime } from '../mime';
import { PickedPhoto, deletePhoto, pickPhoto, savePhoto } from '../photos';
import { ensurePotentialConsent } from '../potential';
import { createStyles } from '../theme';
import { Image } from './CachedImage';
import { GeneratingOverlay } from './GeneratingOverlay';
import { FadeIn, PressableScale } from './Motion';
import { ScanSource, ScanStart } from './ScanStart';
import { ScanSkeleton } from './Skeleton';

type Props = {
  latestPhotoUri?: string;
  undertone: Undertone;
  /** Uses the undertone found here for shades and product matches. */
  onUndertone: (u: Undertone) => void;
};

/** Glam's Color tab: one selfie in, your color season out, with the colors and makeup shades that suit it. */
export function ColorView({ latestPhotoUri, undertone, onUndertone }: Props) {
  const styles = useStyles();
  const [scans, setScans] = useState<ColorScan[] | null>(null);
  const [openAt, setOpenAt] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    loadColorScans().then(setScans);
  }, []);
  if (!scans) return <ScanSkeleton aspect={6 / 5} />;
  const scan = scans.find((s) => s.at === openAt) ?? scans[0] ?? null;

  const start = async (source: ScanSource) => {
    if (pending || !(await ensurePotentialConsent())) return;
    const p: PickedPhoto | null =
      source === 'latest'
        ? latestPhotoUri ? { uri: latestPhotoUri, mimeType: guessMime(latestPhotoUri) } : null
        : await pickPhoto(source, true, source === 'camera');
    if (!p) return;
    setError(null);
    setPending(p.uri);
    try {
      const result = await analyzeColors(p.base64 ?? (await new File(p.uri).base64()), p.mimeType);
      const next: ColorScan = { ...result, photoUri: await savePhoto(p.uri), at: new Date().toISOString() };
      const all = [next, ...scans];
      setScans(all);
      setOpenAt(next.at);
      await saveColorScans(all);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setPending(null);
    }
  };
  const again = () =>
    Alert.alert('New color analysis', 'Daylight, no makeup, hair showing, no filter.', [
      ...(latestPhotoUri ? [{ text: 'Use my latest photo', onPress: () => start('latest') }] : []),
      { text: 'Upload photo', onPress: () => start('library') },
      { text: 'Take selfie', onPress: () => start('camera') },
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  const confirmDelete = (s: ColorScan) =>
    Alert.alert('Delete this analysis?', 'Its photo and result are removed from this phone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          const rest = scans.filter((x) => x.at !== s.at);
          setScans(rest);
          void saveColorScans(rest);
          deletePhoto(s.photoUri);
        },
      },
    ]);

  const season = scan && SEASONS[scan.season];
  return (
    <ScrollView ref={scroller} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      {pending ? (
        <View style={styles.reading}>
          <Image source={{ uri: pending }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          <GeneratingOverlay title="Reading your colors" />
        </View>
      ) : scan && season ? (
        <FadeIn key={scan.at}>
          <Drapes photo={{ uri: scan.photoUri }} season={season} />
          <Text style={styles.kicker}>Your color season</Text>
          <Text style={styles.season}>{season.name}</Text>
          <Text style={styles.about}>{season.about}</Text>

          <Text style={styles.group}>Your coloring</Text>
          <View style={styles.card}>
            <View style={styles.tones}>
              {([['Skin', scan.skin], ['Hair', scan.hair], ['Eyes', scan.eyes]] as const).map(([label, color]) => (
                <View key={label} style={styles.tone}>
                  <View style={[styles.toneDot, { backgroundColor: color }]} />
                  <Text style={styles.toneText}>{label}</Text>
                </View>
              ))}
            </View>
            <Scale from="Cool" to="Warm" at={{ cool: 0, neutral: 1, warm: 2 }[scan.undertone]} value={`${scan.undertone} undertone`} />
            <Scale from="Light" to="Deep" at={{ light: 0, medium: 1, deep: 2 }[scan.depth]} value={`${scan.depth} depth`} />
            <Scale from="Soft" to="Striking" at={{ low: 0, medium: 1, high: 2 }[scan.contrast]} value={`${scan.contrast} contrast`} />
            {!!scan.why && <Text style={styles.why}>{scan.why}</Text>}
          </View>

          <Text style={styles.group}>Your makeup shades</Text>
          <View style={styles.shades}>
            {season.makeup.map(([part, shades, hex]) => (
              <View key={part} style={styles.shade}>
                <View style={[styles.shadeColor, { backgroundColor: hex }]} />
                <View style={styles.shadeBody}>
                  <Text style={styles.shadePart}>{part}</Text>
                  <Text style={styles.shadeText}>{shades}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={styles.metal}>
            <Text style={styles.shadePart}>Jewelry</Text>
            <Text style={styles.metalText}>{season.metal}</Text>
          </View>

          <View style={{ gap: 10, marginTop: 22 }}>
            <PressableScale style={styles.primary} onPress={again} accessibilityRole="button">
              <Text style={styles.primaryText}>New analysis</Text>
            </PressableScale>
            {scan.undertone !== undertone && (
              <PressableScale style={styles.secondary} onPress={() => onUndertone(scan.undertone)} accessibilityRole="button">
                <Text style={styles.secondaryText}>Use {scan.undertone} undertone for my matches</Text>
              </PressableScale>
            )}
          </View>
        </FadeIn>
      ) : (
        <FadeIn>
          <Drapes photo={LOOK_IMAGES['sun-kissed']} season={SEASONS['true-autumn']} example />
          <Text style={[styles.season, { marginTop: 24 }]}>Find your colors</Text>
          <Text style={styles.about}>
            One selfie in daylight shows your color season, the shades that light up your face, and the makeup to match.
          </Text>
          <ScanStart latestPhotoUri={latestPhotoUri} onStart={start} />
        </FadeIn>
      )}
      {error && <Text style={styles.error}>{error}</Text>}

      {scans.length > 0 && (
        <>
          <Text style={styles.group}>Your history</Text>
          <View style={styles.history}>
            {scans.map((s) => (
              <Pressable
                key={s.at}
                style={styles.cell}
                disabled={!!pending}
                onPress={() => {
                  setError(null);
                  setOpenAt(s.at);
                  scroller.current?.scrollTo({ y: 0, animated: true });
                }}
                onLongPress={() => confirmDelete(s)}
                accessibilityRole="button"
                accessibilityLabel={SEASONS[s.season].name}
                accessibilityHint="Opens it. Press and hold to delete."
                accessibilityState={{ selected: s.at === scan?.at }}
              >
                <View style={[styles.cellCard, s.at === scan?.at && styles.cellOn]}>
                  <Image source={{ uri: s.photoUri }} style={styles.cellImg} resizeMode="cover" />
                  <View style={{ flexDirection: 'row' }}>
                    {SEASONS[s.season].best.slice(0, 6).map(([hex]) => (
                      <View key={hex} style={{ flex: 1, height: 14, backgroundColor: hex }} />
                    ))}
                  </View>
                </View>
                <Text style={styles.cellText} numberOfLines={1}>{SEASONS[s.season].name}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
      <Text style={styles.fine}>
        An AI estimate from one photo: light and camera can shift colors. Your photo is sent to Anthropic to read it.
      </Text>
    </ScrollView>
  );
}

/** Your photo on a drape of color, like an in-person color analysis: tap a color to hold it up to your face. */
function Drapes({ photo, season, example }: { photo: ImageSourcePropType; season: Season; example?: boolean }) {
  const styles = useStyles();
  const [list, setList] = useState<'best' | 'avoid'>('best');
  const [on, setOn] = useState<Swatch>(season.best[0]);
  const show = (which: 'best' | 'avoid') => {
    setList(which);
    setOn(season[which][0]);
  };
  return (
    <View>
      <View style={[styles.drape, { backgroundColor: on[0] }]}>
        <Image source={photo} style={styles.portrait} resizeMode="cover" />
        <View style={styles.pill}>
          <Text style={styles.pillText}>{on[1]}</Text>
        </View>
        {example && (
          <View style={[styles.pill, styles.example]}>
            <Text style={styles.pillText}>Example</Text>
          </View>
        )}
      </View>
      <View style={styles.switch}>
        {(['best', 'avoid'] as const).map((k) => (
          <Pressable key={k} style={[styles.switchTab, list === k && styles.switchOn]} onPress={() => show(k)} accessibilityRole="tab" accessibilityState={{ selected: list === k }}>
            <Text style={[styles.switchText, list === k && styles.switchTextOn]}>{k === 'best' ? 'Best colors' : 'Go easy on'}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.swatches}>
        {season[list].map((c) => (
          <Pressable
            key={c[0]}
            style={[styles.swatchRing, c[0] === on[0] && styles.swatchOn]}
            onPress={() => setOn(c)}
            hitSlop={{ top: 6, bottom: 6 }}
            accessibilityRole="button"
            accessibilityLabel={c[1]}
            accessibilityState={{ selected: c[0] === on[0] }}
          >
            <View style={[styles.swatch, { backgroundColor: c[0] }]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Where you sit between two ends, in three stops. */
function Scale({ from, to, at, value }: { from: string; to: string; at: number; value: string }) {
  const styles = useStyles();
  return (
    <View style={styles.scale} accessible accessibilityLabel={value}>
      <Text style={styles.scaleEnd}>{from}</Text>
      <View style={styles.scaleTrack}>
        {[0, 1, 2].map((i) => <View key={i} style={[styles.scaleStop, i === at && styles.scaleOn]} />)}
      </View>
      <Text style={[styles.scaleEnd, { textAlign: 'right' }]}>{to}</Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 140 },
  reading: { borderRadius: 28, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: colors.fill, aspectRatio: 3 / 4 },
  drape: { borderRadius: 28, borderCurve: 'continuous', alignItems: 'center', paddingTop: 32, paddingBottom: 20, gap: 18, borderWidth: 1, borderColor: colors.separator },
  portrait: { width: 232, height: 232, borderRadius: 116, borderWidth: 5, borderColor: '#fff', backgroundColor: colors.fill },
  pill: { backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 6 },
  pillText: { color: '#0D0D0D', fontSize: 14, fontWeight: '600' },
  example: { position: 'absolute', top: 14, left: 14, paddingHorizontal: 11, paddingVertical: 4 },
  switch: { flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 999, padding: 3, marginTop: 16 },
  switchTab: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 999 },
  switchOn: { backgroundColor: colors.card },
  switchText: { color: colors.muted, fontSize: 14, fontWeight: '500' },
  switchTextOn: { color: colors.ink },
  swatches: { flexDirection: 'row', gap: 3, marginTop: 14 },
  swatchRing: { flex: 1, maxWidth: 52, aspectRatio: 1, borderRadius: 999, padding: 3, borderWidth: 2, borderColor: 'transparent' },
  swatchOn: { borderColor: colors.ink },
  swatch: { flex: 1, borderRadius: 999, borderWidth: 1, borderColor: colors.separator },
  kicker: { color: colors.muted, fontSize: 14, marginTop: 26 },
  season: { color: colors.ink, fontSize: 32, fontWeight: '600', letterSpacing: -0.7, marginTop: 2 },
  about: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 8 },
  group: { color: colors.ink, fontSize: 20, fontWeight: '500', letterSpacing: -0.2, marginTop: 32, marginBottom: 14 },
  card: { borderRadius: 24, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, padding: 18, gap: 16 },
  tones: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 4 },
  tone: { alignItems: 'center', gap: 8 },
  toneDot: { width: 60, height: 60, borderRadius: 30, borderWidth: 1, borderColor: colors.separator },
  toneText: { color: colors.ink, fontSize: 14, fontWeight: '500' },
  scale: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scaleEnd: { width: 54, color: colors.muted, fontSize: 13 },
  scaleTrack: { flex: 1, flexDirection: 'row', gap: 4 },
  scaleStop: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.fill },
  scaleOn: { backgroundColor: colors.rose },
  why: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  shades: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  shade: { flexGrow: 1, flexBasis: '46%', borderRadius: 22, borderCurve: 'continuous', borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  shadeColor: { height: 76 },
  shadeBody: { paddingHorizontal: 14, paddingVertical: 12 },
  shadePart: { color: colors.muted, fontSize: 13 },
  shadeText: { color: colors.ink, fontSize: 15, fontWeight: '500', lineHeight: 20, marginTop: 2 },
  metal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 10, borderRadius: 22, borderCurve: 'continuous', backgroundColor: colors.fill, paddingHorizontal: 16, paddingVertical: 15 },
  metalText: { flexShrink: 1, color: colors.ink, fontSize: 15, fontWeight: '500', textAlign: 'right' },
  primary: { backgroundColor: colors.rose, borderRadius: 999, height: 54, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  secondary: { backgroundColor: colors.fill, borderRadius: 999, height: 52, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.ink, fontSize: 16, fontWeight: '600' },
  history: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  cell: { width: '33.333%', padding: 4, marginBottom: 6 },
  cellCard: { borderRadius: 18, borderCurve: 'continuous', overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  cellOn: { borderColor: colors.rose },
  cellImg: { width: '100%', aspectRatio: 1, backgroundColor: colors.fill },
  cellText: { color: colors.muted, fontSize: 13, marginTop: 5 },
  error: { color: colors.bad, fontSize: 15, marginTop: 16, textAlign: 'center' },
  fine: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 24 },
}));
