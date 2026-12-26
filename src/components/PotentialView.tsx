import { File } from 'expo-file-system';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { deletePhoto, PickedPhoto, pickPhoto, savePhoto } from '../photos';
import { guessMime } from '../mime';
import { GlamHistory } from './GlamHistory';
import { GlowUpCard } from './GlowUpCard';
import {
  AREAS, FEATURE_LABEL, FeatureScore, PotentialScan, average, ensurePotentialConsent, gradeWord, loadScans, ratePotential, saveScans,
} from '../potential';
import { PHOTO_SCRIM } from '../scrim';
import { createStyles, useTheme } from '../theme';
import { LOOK_IMAGES } from '../data/looks';
import { Image } from './CachedImage';
import { GeneratingOverlay } from './GeneratingOverlay';
import { FadeIn, PressableScale } from './Motion';
import { ScanSource, ScanStart } from './ScanStart';
import { ScanSkeleton } from './Skeleton';

/** The example scores on the sample photo. */
const SAMPLE: Pick<PotentialScan, 'overall' | 'features'> = {
  overall: 82,
  features: [
    { key: 'radiance', score: 91, status: 'Radiant', comment: '' },
    { key: 'hydration', score: 82, status: 'Hydrated', comment: '' },
    { key: 'under_eyes', score: 68, status: 'A little dark', comment: '' },
  ],
};

/**
 * Glam's Natural tab: upload a bare-faced selfie, get a percentage for each part of your skin and
 * features (100% means nothing to improve) and a comment on what would help.
 */
export function PotentialView({ latestPhotoUri }: { latestPhotoUri?: string }) {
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
  const focus = scan ? scan.features.filter((f) => f.score < 85 && couldTell(f)).sort((a, b) => a.score - b.score).slice(0, 3) : [];
  return (
    <ScrollView ref={scroller} contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.body}>
      {!photo ? (
        // No scan yet: what you'll get
        <FadeIn>
          {/* A sample scan: a bare-skin photo with its grade widgets, so it's clear what you'll get */}
          <View style={styles.photoWrap}>
            <Image source={LOOK_IMAGES['glass-skin']} style={styles.photo} resizeMode="cover" />
            <PhotoGrade scan={SAMPLE} />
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
            {pending ? <GeneratingOverlay title="Reading your features" /> : scan && <PhotoGrade scan={scan} />}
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
              <Areas scan={scan} before={before} />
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

/** The scan gives a neutral score, with this status, to anything the photo doesn't show. Those are never highlighted. */
const couldTell = (f: FeatureScore) => !/hard to tell/i.test(f.status);

/** How a score is colored everywhere below the photo. */
const useTone = () => {
  const { colors } = useTheme();
  return (score: number) => (score >= 85 ? colors.good : score >= 65 ? colors.rose : colors.bad);
};

/** The grade over the photo: a soft fade with the overall score, your best feature and the one to work on. */
function PhotoGrade({ scan }: { scan: Pick<PotentialScan, 'overall' | 'features'> }) {
  const styles = useStyles();
  const ranked = scan.features.filter(couldTell).sort((a, b) => b.score - a.score);
  const best = ranked[0];
  const last = ranked[ranked.length - 1];
  return (
    <View style={styles.grade} pointerEvents="none">
      <View style={styles.gradeRow}>
        <View style={[styles.glass, styles.gradeMain]} accessible accessibilityLabel={`Overall ${scan.overall} percent, ${gradeWord(scan.overall)}`}>
          <Ring score={scan.overall} />
          <Text style={styles.gradeWord}>{gradeWord(scan.overall)}</Text>
        </View>
        {best && last && (
          <View style={styles.gradeSide}>
            <MiniGrade title="Best" f={best} />
            {last !== best && <MiniGrade title={last.score >= 85 ? 'Lowest' : 'Work on'} f={last} />}
          </View>
        )}
      </View>
    </View>
  );
}

function MiniGrade({ title, f }: { title: string; f: FeatureScore }) {
  const styles = useStyles();
  const name = FEATURE_LABEL[f.key] ?? f.key;
  return (
    <View style={[styles.glass, styles.mini]} accessible accessibilityLabel={`${title}: ${name}, ${f.score} percent`}>
      <View style={styles.miniHead}>
        <Text style={styles.miniTitle}>{title}</Text>
        <Text style={styles.miniScore}>{f.score}%</Text>
      </View>
      <Text style={styles.miniName} numberOfLines={1}>{name}</Text>
      <View style={styles.miniTrack}>
        <View style={[styles.miniFill, { width: `${f.score}%` }]} />
      </View>
    </View>
  );
}

const TICKS = 40;
/** The overall score in a ring of ticks lit up to the percentage. */
function Ring({ score }: { score: number }) {
  const styles = useStyles();
  return (
    <View style={styles.ring}>
      {Array.from({ length: TICKS }, (_, i) => (
        <View key={i} style={[styles.tickArm, { transform: [{ rotate: `${(i * 360) / TICKS}deg` }] }]}>
          <View style={[styles.tick, i < Math.round((score / 100) * TICKS) && styles.tickOn]} />
        </View>
      ))}
      <Text style={styles.ringNum}>{score}</Text>
    </View>
  );
}

/** A widget per area of the face with its grade; the picked one lists its scores underneath. */
function Areas({ scan, before }: { scan: PotentialScan; before?: PotentialScan }) {
  const styles = useStyles();
  const tone = useTone();
  const [picked, setPicked] = useState<string | null>(null);
  const areas = AREAS.map((a) => {
    const rows = scan.features.filter((f) => a.keys.includes(f.key));
    const was = before?.features.filter((f) => a.keys.includes(f.key)) ?? [];
    const score = average(rows);
    return { title: a.title, rows, score, diff: was.length ? score - average(was) : null };
  }).filter((a) => a.rows.length > 0);
  // The lowest area is open to begin with: it's the one with the most to say.
  const open = areas.find((a) => a.title === picked) ?? [...areas].sort((a, b) => a.score - b.score)[0];
  if (!open) return null;
  return (
    <>
      <Text style={styles.group}>Your grades</Text>
      <View style={styles.widgets}>
        {areas.map((a) => {
          const on = a === open;
          return (
            <Pressable
              key={a.title}
              style={[styles.widget, on && styles.widgetOn]}
              onPress={() => setPicked(a.title)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${a.title}, ${a.score} percent, ${gradeWord(a.score)}${a.diff == null ? '' : `, ${change(a.diff)} since last scan`}`}
            >
              <Text style={styles.widgetTitle} numberOfLines={1}>{a.title}</Text>
              <View style={styles.widgetHead}>
                <Text style={[styles.widgetScore, { color: tone(a.score) }]}>{a.score}%</Text>
                {!!a.diff && <Diff d={a.diff} />}
              </View>
              <View style={styles.track}>
                <View style={[styles.fill, { width: `${a.score}%`, backgroundColor: tone(a.score) }]} />
              </View>
              <Text style={styles.widgetWord}>{gradeWord(a.score)}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.group}>{open.title}</Text>
      <View style={styles.list}>
        {open.rows.map((f, i) => (
          <Row key={f.key} f={f} was={before?.features.find((b) => b.key === f.key)?.score} first={i === 0} />
        ))}
      </View>
    </>
  );
}

/** Points up or down since the scan before. */
function Diff({ d }: { d: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  return <Text style={[styles.diff, { color: d > 0 ? colors.good : colors.bad }]}>{d > 0 ? '↑' : '↓'} {Math.abs(d)}</Text>;
}

/** One score: name, status and percentage on a bar. Tap for what was seen and what would help. */
function Row({ f, was, first }: { f: FeatureScore; was?: number; first: boolean }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const [open, setOpen] = useState(first);
  const tone = useTone()(f.score);
  const diff = was == null ? 0 : f.score - was;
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
        {diff !== 0 && <Diff d={diff} />}
        <Text style={[styles.featureScore, { color: tone }]}>{f.score}%</Text>
        <SymbolView
          name={open ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
          size={12} weight="semibold" tintColor={colors.tertiary} fallback={null}
        />
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${f.score}%`, backgroundColor: tone }]} />
      </View>
      {open && (
        <View style={styles.details}>
          {!!f.seen && <Detail label="What we see" text={f.seen} />}
          {!!f.comment && (f.seen ? <Detail label={f.score >= 95 ? 'Keep it up' : 'What to do'} text={f.comment} /> : <Text style={styles.tip}>{f.comment}</Text>)}
          {!!f.helps?.length && (
            <View style={{ gap: 6 }}>
              <Text style={styles.detailLabel}>What helps</Text>
              <View style={styles.helps}>
                {f.helps.map((h) => (
                  <View key={h} style={styles.help}>
                    <Text style={styles.helpText}>{h}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}
          {!!f.avoid && <Detail label="Go easy on" text={f.avoid} />}
          {!!f.timeframe && <Detail label="When it shows" text={f.timeframe} />}
        </View>
      )}
    </Pressable>
  );
}

function Detail({ label, text }: { label: string; text: string }) {
  const styles = useStyles();
  return (
    <View style={{ gap: 2 }}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.tip}>{text}</Text>
    </View>
  );
}

const useStyles = createStyles((colors) => ({
  body: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 140 },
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
  grade: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end', padding: 12, backgroundImage: PHOTO_SCRIM },
  gradeRow: { flexDirection: 'row', gap: 8 },
  // White on the dark fade in both light and dark mode, since it always sits on a photo.
  glass: {
    borderRadius: 20, borderCurve: 'continuous', borderWidth: 1, borderColor: 'rgba(255,255,255,0.26)',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  gradeMain: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  gradeWord: { color: '#fff', fontSize: 13, fontWeight: '600' },
  gradeSide: { flex: 1, gap: 8 },
  mini: { flex: 1, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  miniHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  miniTitle: { color: 'rgba(255,255,255,0.85)', fontSize: 12 },
  miniScore: { color: '#fff', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  miniName: { color: '#fff', fontSize: 15, fontWeight: '600' },
  miniTrack: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden', marginTop: 5 },
  miniFill: { height: 4, borderRadius: 2, backgroundColor: '#FF8DB8' },
  ring: { width: 88, height: 88, alignItems: 'center', justifyContent: 'center' },
  tickArm: { position: 'absolute', top: 0, bottom: 0, width: 3, alignItems: 'center' },
  tick: { width: 2.5, height: 8, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' },
  tickOn: { backgroundColor: '#FF8DB8' },
  ringNum: { color: '#fff', fontSize: 32, fontWeight: '600', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  widgets: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  widget: {
    flexGrow: 1, flexBasis: '45%', gap: 8, padding: 14, borderRadius: 22, borderCurve: 'continuous', borderWidth: 1.5,
    borderColor: colors.line, backgroundColor: colors.card,
  },
  widgetOn: { borderColor: colors.rose, backgroundColor: colors.roseTint },
  widgetTitle: { color: colors.muted, fontSize: 13, fontWeight: '500' },
  widgetHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  widgetScore: { fontSize: 28, fontWeight: '600', letterSpacing: -0.8, fontVariant: ['tabular-nums'] },
  widgetWord: { color: colors.ink, fontSize: 13, fontWeight: '500' },
  diff: { fontSize: 13, fontWeight: '600', fontVariant: ['tabular-nums'] },
  details: { gap: 12, paddingTop: 2 },
  detailLabel: { color: colors.muted, fontSize: 13 },
  helps: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  help: { borderRadius: 999, backgroundColor: colors.roseSoft, paddingHorizontal: 11, paddingVertical: 6 },
  helpText: { color: colors.ink, fontSize: 13, fontWeight: '500' },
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
